import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createReceiver, digestOf, PORTAL_ORIGIN } from './migrate-receiver/receiver.mjs';

const config = JSON.parse(readFileSync(new URL('../../apps/turn/subdomain.json', import.meta.url), 'utf8'));

/** Just enough of IndexedDB for the receiver: a transaction's writes commit together or not at all. */
function fakeIndexedDB() {
  const data = new Map();
  let created = false;
  const later = (fn) => setImmediate(fn);
  const db = {
    objectStoreNames: { contains: (name) => data.has(name) },
    createObjectStore: (name) => data.set(name, new Map()),
    close() {},
    transaction(names, mode) {
      const work = new Map(names.map((n) => [n, new Map(data.get(n))]));
      let pending = 0;
      let done = false;
      const tx = {
        abort() {
          done = true;
          later(() => tx.onabort?.());
        },
      };
      const settle = () =>
        later(() => {
          if (done || pending > 0) return;
          done = true;
          if (mode === 'readwrite') for (const [n, records] of work) data.set(n, records);
          tx.oncomplete?.();
        });
      const request = (run) => {
        const req = {};
        pending++;
        later(() => {
          if (done) return;
          req.result = run();
          req.onsuccess?.();
          pending--;
          settle();
        });
        return req;
      };
      tx.objectStore = (name) => {
        const records = work.get(name);
        return {
          count: () => request(() => records.size),
          getAllKeys: () => request(() => [...records.keys()]),
          getAll: () => request(() => [...records.values()].map((v) => structuredClone(v))),
          clear: () => request(() => records.clear()),
          put: (value, key) => request(() => records.set(key, structuredClone(value))),
        };
      };
      settle();
      return tx;
    },
  };
  return {
    data,
    open() {
      const req = { result: db };
      later(() => {
        if (!created) req.onupgradeneeded?.();
        created = true;
        req.onsuccess?.();
      });
      return req;
    },
  };
}

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
  };
}

/** A receiver framed by the portal (hidden iframe) or opened by it (top-level window). */
function setup({ mode = 'iframe', local } = {}) {
  const replies = [];
  const portal = { postMessage: (message, origin) => replies.push({ message, origin }) };
  const win = { indexedDB: fakeIndexedDB(), localStorage: fakeStorage(local), opener: null };
  win.parent = mode === 'iframe' ? portal : win;
  if (mode === 'window') win.opener = portal;
  const handle = createReceiver(config, win);
  const send = async (data, origin = PORTAL_ORIGIN, source = portal) => {
    const before = replies.length;
    await handle({ data, origin, source });
    return replies.length > before ? replies.at(-1) : undefined;
  };
  return { win, send, replies };
}

const payload = (extra = {}) => ({
  type: 'hp-migrate-write',
  appId: 'turn',
  dbName: 'turn_data',
  stores: {
    _meta: [{ key: 'data_split', value: '2026-12-01T00:00:00.000Z' }],
    lists: [{ key: 'starter-foods', value: { position: 0, value: { id: 'starter-foods', name: 'Foods', entries: ['Pizza'] } } }],
    fields: [{ key: 'wheel', value: ['Pizza'] }, { key: 'settings', value: { vibrate: true } }],
  },
  localStorage: { turn_legal_ack_v1: '{"version":"x"}' },
  ...extra,
});

for (const mode of ['iframe', 'window']) {
  test(mode + ' mode: ping, then write, keeping out-of-line keys', async () => {
    const { win, send } = setup({ mode });
    const ready = await send({ type: 'hp-migrate-ping' });
    assert.equal(ready.origin, PORTAL_ORIGIN);
    assert.equal(ready.message.type, 'hp-migrate-ready');
    assert.equal(ready.message.appId, 'turn');
    assert.equal(ready.message.hasExistingData, false);

    const { message, origin } = await send(payload());
    assert.equal(origin, PORTAL_ORIGIN);
    assert.equal(message.ok, true, message.reason);
    assert.deepEqual(message.counts, { stores: { _meta: 1, data: 0, lists: 1, fields: 2, achievements: 0 }, localStorage: 1 });
    assert.equal(message.digest, await digestOf(config, payload().stores, payload().localStorage));
    assert.deepEqual([...win.indexedDB.data.get('fields').keys()], ['wheel', 'settings']);
    assert.deepEqual(win.indexedDB.data.get('fields').get('settings'), { vibrate: true });
    assert.equal(win.localStorage.getItem('turn_legal_ack_v1'), '{"version":"x"}');
  });
}

test('the digest does not depend on entry or object key order', async () => {
  const a = await digestOf(config, { fields: [{ key: 'b', value: { x: 1, y: 2 } }, { key: 'a', value: 1 }] }, {});
  const b = await digestOf(config, { fields: [{ key: 'a', value: 1 }, { key: 'b', value: { y: 2, x: 1 } }] }, {});
  assert.equal(a, b);
});

test('other origins and other windows get no answer and change nothing', async () => {
  const { win, send, replies } = setup();
  for (const origin of ['https://evil.example', 'http://horsepocket.com', 'https://turn.horsepocket.com', 'null']) {
    assert.equal(await send(payload(), origin), undefined);
  }
  assert.equal(await send(payload(), PORTAL_ORIGIN, { postMessage: () => assert.fail('replied') }), undefined);
  assert.equal(replies.length, 0);
  assert.equal(win.indexedDB.data.size, 0);
  assert.equal(win.localStorage.length, 0);
});

test('only this app, its stores and its localStorage prefix are accepted', async () => {
  const bad = [
    [{ appId: 'founding' }, 'wrong-app'],
    [{ dbName: 'shed_data' }, 'wrong-database'],
    [{ stores: { other: [] } }, 'unknown-store'],
    [{ localStorage: { shed_x: '1' } }, 'bad-local-key'],
    [{ localStorage: { turn_x: 1 } }, 'bad-local-key'],
    [{ stores: { fields: [{ value: 1 }] } }, 'bad-entry'],
    [{ stores: { fields: [{ key: '__proto__', value: 1 }] } }, 'bad-entry'],
    [{ stores: { fields: [{ key: 'a', value: JSON.parse('{"__proto__":1}') }] } }, 'bad-entry'],
    [{ stores: { fields: [{ key: 'a', value: 1 }, { key: 'a', value: 2 }] } }, 'bad-entry'],
  ];
  const { win, send } = setup();
  for (const [change, reason] of bad) {
    const { message } = await send(payload(change));
    assert.deepEqual(message, { type: 'hp-migrate-result', ok: false, reason });
  }
  assert.equal(win.indexedDB.data.size, 0);
  assert.equal(win.localStorage.length, 0);
});

test('a first visit is not existing data: only _meta and the legal acknowledgment', async () => {
  const { send } = setup({ local: { turn_legal_ack_v1: '{}' } });
  assert.equal((await send({ type: 'hp-migrate-ping' })).message.hasExistingData, false);
  assert.equal((await send(payload())).message.ok, true);
});

test('saved data is never overwritten without force: true', async () => {
  const { win, send } = setup();
  assert.equal((await send(payload())).message.ok, true);
  const changed = payload({ stores: { fields: [{ key: 'wheel', value: ['Tacos'] }] }, localStorage: { turn_legal_ack_v1: 'new' } });

  assert.equal((await send({ type: 'hp-migrate-ping' })).message.hasExistingData, true);
  const refused = (await send(changed)).message;
  assert.equal(refused.ok, false);
  assert.equal(refused.reason, 'existing-data');
  assert.equal(refused.existingCounts.stores.lists, 1);
  assert.deepEqual(win.indexedDB.data.get('fields').get('wheel'), ['Pizza']);
  assert.equal(win.localStorage.getItem('turn_legal_ack_v1'), '{"version":"x"}');
  assert.equal((await send({ ...changed, force: 'yes' })).message.reason, 'existing-data');

  const forced = (await send({ ...changed, force: true })).message;
  assert.equal(forced.ok, true, forced.reason);
  assert.deepEqual(win.indexedDB.data.get('fields').get('wheel'), ['Tacos']);
  assert.equal(win.indexedDB.data.get('lists').size, 0);
});

test('other localStorage data for the app also blocks a write', async () => {
  const { send } = setup({ local: { turn_something: '1' } });
  assert.equal((await send(payload())).message.reason, 'existing-data');
});
