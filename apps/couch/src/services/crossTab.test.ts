import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browserSkip, sleep, startBrowser } from '../../../../packages/shared/test/helpers/chrome.ts';
import { DB_VERSION, LEADS_SPLIT_MARK, STORE_NAMES, STORES } from './persist.ts';

// Real IndexedDB in Chrome, two pages (#152): the old `leads` document moves into field records,
// and a stale second page picks up the other page's followed lead names.

const OPEN = `hp.openAppDatabase({ appId: 'couch', stores: ${JSON.stringify(STORE_NAMES)}, version: ${DB_VERSION} })`;
const SPLIT = `(db) => hp.splitDocStore({
  appId: 'couch', database: db, from: 'leads', mark: '${LEADS_SPLIT_MARK}',
  split: (old) => new Map([['leads', new Map(Object.entries(hp.persist.leadFields(hp.persist.leadsFromFields({ doc: old }))))]]),
})`;

test('Couch: old followed leads move to field records; a stale second page sees the other page\'s follows', { skip: browserSkip }, async () => {
  const browser = await startBrowser('../../apps/couch/test-browser');
  try {
    const a = await browser.newPage();
    // An earlier version saved the followed lead names as one document.
    await a.ev(`(async () => { const db = await ${OPEN}; await db.saveDoc('leads', { names: ['Ann', 'Bob'] }); db.close(); })()`);
    const moved = await a.ev<{ result: string; names: string[]; old: unknown }>(`(async () => {
      const db = await ${OPEN};
      const result = await (${SPLIT})(db);
      const out = { result, names: (await hp.persist.loadCouchLists(db)).followedLeadNames, old: (await db.readDoc('leads')) ?? null };
      db.close();
      return out;
    })()`);
    assert.equal(moved.result, 'moved');
    assert.deepEqual(moved.names, ['Ann', 'Bob'], 'same names, same order');
    assert.equal(moved.old, null, 'old document removed after the check');

    // Two pages load the same data.
    const b = await browser.newPage();
    const load = `(async () => {
      window.db = await ${OPEN};
      window.names = (await hp.persist.loadCouchLists(db)).followedLeadNames;
      window.heard = 0;
      db.onChangedElsewhere(async (stores) => {
        if (!stores.has('${STORES.leads}')) return;
        window.names = (await hp.persist.loadCouchLists(db)).followedLeadNames;
        window.heard++;
      });
      return window.names;
    })()`;
    assert.deepEqual(await a.ev(load), ['Ann', 'Bob']);
    assert.deepEqual(await b.ev(load), ['Ann', 'Bob']);

    // Page A follows Cy. Page B, still holding the old copy, waits for the notice and reloads.
    await a.ev(`(async () => { names = [...names, 'Cy']; return hp.persist.saveLeadNames(db, names); })()`);
    let bNames: unknown = null;
    for (let i = 0; i < 40; i++) {
      if ((await b.ev<number>('window.heard')) > 0) break;
      await sleep(100);
    }
    bNames = await b.ev('window.names');
    assert.deepEqual(bNames, ['Ann', 'Bob', 'Cy'], 'page B picked up page A\'s follow');
    // Page B then follows Dee on top of what it picked up.
    await b.ev(`(async () => { names = [...names, 'Dee']; return hp.persist.saveLeadNames(db, names); })()`);
    const after = await a.ev<string[]>(`(async () => { const fresh = await ${OPEN}; const n = (await hp.persist.loadCouchLists(fresh)).followedLeadNames; fresh.close(); return n; })()`);
    assert.deepEqual(after, ['Ann', 'Bob', 'Cy', 'Dee'], 'both pages\' follows kept');
    assert.equal(
      await a.ev(`(async () => { const db2 = await ${OPEN}; const r = await (${SPLIT})(db2); db2.close(); return r; })()`),
      'already-done'
    );
  } finally {
    await browser.stop();
  }
});
