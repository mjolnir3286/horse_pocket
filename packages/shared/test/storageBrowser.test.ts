import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browserSkip, startBrowser } from './helpers/chrome.ts';

// Real IndexedDB in Chrome (#266, #152): moving a one-document store into per-record stores,
// and two tabs editing different items.

const OLD_DOC = {
  timeframe: 'monthly',
  rows: [
    { id: '3f1c2b9e-0000-4000-8000-000000000001', name: 'Rent', amount: 1450 },
    { id: '07aa0000-0000-4000-8000-000000000002', name: 'Groceries', amount: 600.5 },
    { id: 'federal', name: 'Federal Income', amount: 12.5 },
  ],
};

const SPLIT = `(old) => new Map([
  ['rows', hp.listEntries(old.rows, (r) => r.id)],
  ['fields', hp.fieldEntries({ timeframe: old.timeframe })],
])`;

test('one-document data moves into per-record stores; two stale tabs keep both edits', { skip: browserSkip }, async () => {
  const browser = await startBrowser('test/fixtures-storage');
  try {
    const a = await browser.newPage();
    // An earlier version saved everything as one document.
    await a.ev(`(async () => { const db = await hp.openAppDatabase({ appId: 't', stores: ['data'], version: 1 }); await db.saveDoc('data', ${JSON.stringify(OLD_DOC)}); db.close(); })()`);

    const open = `hp.openAppDatabase({ appId: 't', stores: ['data', 'rows', 'fields'], version: 2 })`;
    const moved = await a.ev<{ result: string; rows: unknown; fields: unknown; old: unknown }>(`(async () => {
      const db = await ${open};
      const result = await hp.splitDocStore({ appId: 't', database: db, from: 'data', split: ${SPLIT} });
      const out = { result, rows: await db.loadList('rows'), fields: await db.loadFields('fields'), old: await db.readDoc('data') ?? null };
      db.close();
      return out;
    })()`);
    assert.equal(moved.result, 'moved');
    assert.deepEqual(moved.rows, OLD_DOC.rows, 'same rows, same order');
    assert.deepEqual(moved.fields, { timeframe: 'monthly' });
    assert.equal(moved.old, null, 'old document removed after the check');

    // Two tabs load the same data.
    const b = await browser.newPage();
    const load = `(async () => { window.db = await ${open}; window.rows = await db.loadList('rows'); window.heard = []; db.onChangedElsewhere((s) => window.heard.push(...s)); return window.rows.length; })()`;
    assert.equal(await a.ev(load), 3);
    assert.equal(await b.ev(load), 3);
    // Tab A renames the first row. Tab B, still holding the old copy, edits the second row.
    await a.ev(`(async () => { rows = rows.map((r, i) => i === 0 ? { ...r, name: 'Mortgage' } : r); return db.saveList('rows', rows, (r) => r.id); })()`);
    await b.ev(`(async () => { rows = rows.map((r, i) => i === 1 ? { ...r, amount: 650 } : r); return db.saveList('rows', rows, (r) => r.id); })()`);
    await new Promise((r) => setTimeout(r, 400));
    const after = await a.ev<{ name: string; amount: number }[]>(`(async () => { const fresh = await ${open}; const rows = await fresh.loadList('rows'); fresh.close(); return rows; })()`);
    assert.equal(after[0].name, 'Mortgage', "tab A's edit kept");
    assert.equal(after[1].amount, 650, "tab B's edit kept");
    assert.equal(after.length, 3);
    // Each tab heard the other's save, so it can reload. A hidden tab's timers run late, so poll.
    const heard = async (page: typeof a) => {
      for (let i = 0; i < 30; i++) {
        const got = await page.ev<string[]>('window.heard');
        if (got.length > 0) return got;
        await new Promise((r) => setTimeout(r, 100));
      }
      return [];
    };
    assert.deepEqual(await heard(b), ['rows']);
    assert.deepEqual(await heard(a), ['rows']);
    // A second start finds the move done.
    assert.equal(await a.ev(`(async () => { const db2 = await ${open}; const r = await hp.splitDocStore({ appId: 't', database: db2, from: 'data', split: ${SPLIT} }); db2.close(); return r; })()`), 'already-done');
  } finally {
    await browser.stop();
  }
});
