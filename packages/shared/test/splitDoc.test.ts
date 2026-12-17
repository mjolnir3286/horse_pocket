import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  SPLIT_FLAG,
  fieldEntries,
  listEntries,
  listFromRecords,
  recordSignature,
  sameEntries,
  splitDocStore,
  type SplitDatabase,
} from '../src/core/index.ts';

interface Row {
  id: string;
  name: string;
}

test('listEntries and listFromRecords keep the order, ties by id', () => {
  const rows: Row[] = [
    { id: 'z', name: 'first' },
    { id: 'a', name: 'second' },
  ];
  const entries = listEntries(rows, (r) => r.id);
  // The database returns records by key, not by place.
  const keys = [...entries.keys()].sort();
  assert.deepEqual(listFromRecords<Row>(keys, keys.map((k) => entries.get(k))), rows);
  // Two tabs each added at place 2: both kept, by id.
  const both = listFromRecords<Row>(['b', 'c', 'a'], [{ position: 2, value: { id: 'b', name: 'B' } }, { position: 2, value: { id: 'c', name: 'C' } }, { position: 0, value: { id: 'a', name: 'A' } }]);
  assert.deepEqual(both.map((r) => r.id), ['a', 'b', 'c']);
  // Junk records are skipped.
  assert.deepEqual(listFromRecords(['x'], ['junk']), []);
});

test('fieldEntries leaves out undefined fields', () => {
  assert.deepEqual([...fieldEntries({ a: 1, b: undefined, c: { d: 2 } }).keys()], ['a', 'c']);
});

class FakeDb implements SplitDatabase {
  meta = new Map<string, unknown>();
  docs = new Map<string, unknown>();
  stores = new Map<string, Map<string, unknown>>();
  failWrite = false;
  corrupt = false;
  async readMeta(key: string) {
    return this.meta.get(key);
  }
  async writeMeta(key: string, value: unknown) {
    this.meta.set(key, value);
    return true;
  }
  async readDoc(store: string) {
    return this.docs.get(store);
  }
  async readEntries(store: string) {
    const map = new Map(this.stores.get(store) ?? []);
    if (this.corrupt && map.size > 0) map.delete([...map.keys()][0]);
    return map;
  }
  async replaceStores(contents: ReadonlyMap<string, ReadonlyMap<string, unknown>>) {
    if (this.failWrite) throw new Error('quota');
    for (const [name, entries] of contents) this.stores.set(name, new Map(JSON.parse(JSON.stringify([...entries]))));
  }
  async deleteDoc(store: string) {
    this.docs.delete(store);
    return true;
  }
}

const OLD = { rows: [{ id: 'r1', name: 'Rent' }, { id: 'r2', name: 'Food' }], setting: 'monthly' };
const split = (old: unknown) => {
  const doc = old as typeof OLD;
  if (!Array.isArray(doc?.rows)) return null;
  return new Map<string, Map<string, unknown>>([
    ['rows', listEntries(doc.rows, (r) => r.id)],
    ['fields', fieldEntries({ setting: doc.setting })],
  ]);
};

test('splitDocStore moves, verifies, marks, then deletes the old document', async () => {
  const db = new FakeDb();
  db.docs.set('data', OLD);
  assert.equal(await splitDocStore({ appId: 't', database: db, from: 'data', split, locks: null }), 'moved');
  assert.ok(db.meta.get(SPLIT_FLAG));
  assert.equal(db.docs.has('data'), false);
  assert.equal(db.stores.get('rows')!.size, 2);
  assert.equal(await splitDocStore({ appId: 't', database: db, from: 'data', split, locks: null }), 'already-done');
});

test('splitDocStore keeps the old document when the write, the read-back or the app check fails', async () => {
  for (const failure of ['write', 'corrupt', 'check'] as const) {
    const db = new FakeDb();
    db.docs.set('data', OLD);
    db.failWrite = failure === 'write';
    db.corrupt = failure === 'corrupt';
    const result = await splitDocStore({ appId: 't', database: db, from: 'data', split, check: async () => failure !== 'check', locks: null });
    assert.equal(result, 'failed', failure);
    assert.equal(db.meta.has(SPLIT_FLAG), false, failure);
    assert.equal(recordSignature(db.docs.get('data')), recordSignature(OLD), failure);
    // The next start retries and succeeds.
    db.failWrite = false;
    db.corrupt = false;
    assert.equal(await splitDocStore({ appId: 't', database: db, from: 'data', split, locks: null }), 'moved', failure);
  }
});

test('splitDocStore: nothing saved, and an unusable old document left in place', async () => {
  const empty = new FakeDb();
  assert.equal(await splitDocStore({ appId: 't', database: empty, from: 'data', split, locks: null }), 'nothing-to-move');
  const junk = new FakeDb();
  junk.docs.set('data', 'junk');
  assert.equal(await splitDocStore({ appId: 't', database: junk, from: 'data', split, locks: null }), 'unusable');
  assert.equal(junk.docs.get('data'), 'junk');
  assert.equal(await splitDocStore({ appId: 't', database: junk, from: 'data', split, locks: null }), 'already-done');
  assert.equal(junk.docs.get('data'), 'junk');
});

test('splitDocStore finishes a cleanup that was cut short', async () => {
  const db = new FakeDb();
  db.meta.set(SPLIT_FLAG, '2026-12-16T00:00:00.000Z');
  db.docs.set('data', OLD);
  assert.equal(await splitDocStore({ appId: 't', database: db, from: 'data', split, locks: null }), 'already-done');
  assert.equal(db.docs.has('data'), false);
});

test('sameEntries compares records exactly', () => {
  const a = new Map<string, unknown>([['x', { n: 1 }]]);
  assert.equal(sameEntries(a, new Map([['x', { n: 1 }]])), true);
  assert.equal(sameEntries(a, new Map([['x', { n: 2 }]])), false);
  assert.equal(sameEntries(a, new Map()), false);
});
