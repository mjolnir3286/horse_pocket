import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browserSkip, sleep, startBrowser } from '../../../../packages/shared/test/helpers/chrome.ts';
import { DB_VERSION, STORE_NAMES, VIEW_SPLIT_MARK } from './persist.ts';
import { DEFAULT_VIEW } from './views.ts';

// Real IndexedDB in Chrome, two pages (#152): the old `view` document moves into field records,
// and two pages changing different view choices keep both changes.

const OPEN = `hp.openAppDatabase({ appId: 'loft', stores: ${JSON.stringify([...STORE_NAMES, 'achievements'])}, version: ${DB_VERSION} })`;
const OLD = JSON.stringify({ ...DEFAULT_VIEW, hideFinished: false });
const SPLIT = `(db) => hp.splitDocStore({
  appId: 'loft', database: db, from: 'view', mark: '${VIEW_SPLIT_MARK}',
  split: (old) => new Map([['view', new Map(Object.entries(hp.persist.viewFields(hp.sanitizeView(old))))]]),
})`;

type View = typeof DEFAULT_VIEW;

test('Loft: the old view document moves to field records; two stale pages keep both changes', { skip: browserSkip }, async () => {
  const browser = await startBrowser('../../apps/loft/test-browser');
  try {
    const a = await browser.newPage();
    await a.ev(`(async () => { const db = await ${OPEN}; await db.saveDoc('view', ${OLD}); db.close(); })()`);
    const moved = await a.ev<{ result: string; view: View; old: unknown }>(`(async () => {
      const db = await ${OPEN};
      const result = await (${SPLIT})(db);
      const out = { result, view: (await hp.persist.loadLoftData(db)).view, old: (await db.readDoc('view')) ?? null };
      db.close();
      return out;
    })()`);
    assert.equal(moved.result, 'moved');
    assert.deepEqual(moved.view, JSON.parse(OLD), 'view loads back the same');
    assert.equal(moved.old, null, 'old document removed after the check');

    const b = await browser.newPage();
    const load = `(async () => {
      window.db = await ${OPEN};
      window.view = (await hp.persist.loadLoftData(db)).view;
      window.heard = [];
      db.onChangedElsewhere(async (stores) => {
        window.view = (await hp.persist.loadLoftData(db)).view;
        window.heard.push(...stores);
      });
      return window.view;
    })()`;
    assert.deepEqual(await a.ev(load), JSON.parse(OLD));
    assert.deepEqual(await b.ev(load), JSON.parse(OLD));

    // Page A changes the Readlist sort. Page B, still on the old copy, changes the Authors sort and the Finished eye.
    await a.ev(`(async () => hp.persist.saveView(db, { ...view, readlist: { ...view.readlist, sort: 'title' } }))()`);
    await b.ev(`(async () => hp.persist.saveView(db, { ...view, authors: { sort: 'nameZa' }, hideFinished: true }))()`);
    const after = await a.ev<View>(`(async () => { const fresh = await ${OPEN}; const v = (await hp.persist.loadLoftData(fresh)).view; fresh.close(); return v; })()`);
    assert.equal(after.readlist.sort, 'title', "page A's change kept");
    assert.equal(after.authors.sort, 'nameZa', "page B's change kept");
    assert.equal(after.hideFinished, true);

    for (let i = 0; i < 40; i++) {
      if ((await a.ev<string[]>('window.heard')).includes('view') && (await b.ev<string[]>('window.heard')).includes('view')) break;
      await sleep(100);
    }
    assert.deepEqual(await a.ev('window.view'), after, 'page A reloaded both changes');
    assert.deepEqual(await b.ev('window.view'), after, 'page B reloaded both changes');
  } finally {
    await browser.stop();
  }
});
