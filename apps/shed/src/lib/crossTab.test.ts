import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browserSkip, sleep, startBrowser } from '../../../../packages/shared/test/helpers/chrome.ts';
import { DB_VERSION, STORE_NAMES } from './persist.ts';
import { DEFAULT_PROFILE } from './energy.ts';

// Real IndexedDB in Chrome, two pages (#152): the old profile, water settings and journal filter
// documents move into field records, and two pages changing different values keep both changes.

const OPEN = `hp.openAppDatabase({ appId: 'shed', stores: ${JSON.stringify(STORE_NAMES)}, version: ${DB_VERSION} })`;
const P = JSON.stringify({ ...DEFAULT_PROFILE, age: 40, heightCm: 170 });

/** The same one-time move App.tsx runs for each of the three stores. */
const SPLIT = `(async (db) => {
  const p = hp.persist;
  const results = [];
  const steps = [
    ['profile', (old) => p.profileFields(hp.cleanProfile(old))],
    ['water_settings', (old) => p.waterSettingsFields(hp.cleanWater({ settings: old }).settings)],
    ['journal_filter', (old) => p.journalFilterFields(hp.cleanJournal(old).filter)],
  ];
  for (const [from, fields] of steps) {
    results.push(await hp.splitDocStore({ appId: 'shed', database: db, from, mark: p.FIELDS_SPLIT_MARK + '_' + from,
      split: (old) => new Map([[from, new Map(Object.entries(fields(old)))]]) }));
  }
  return results;
})`;

test('Shed: old settings documents move to field records; two stale pages keep both changes', { skip: browserSkip }, async () => {
  const browser = await startBrowser('../../apps/shed/test-browser');
  try {
    const a = await browser.newPage();
    await a.ev(`(async () => {
      const db = await ${OPEN};
      await db.saveDoc('profile', ${P});
      await db.saveDoc('water_settings', { unit: 'cups', goalFlOz: null, show: true, collapsed: false });
      await db.saveDoc('journal_filter', { filter: ['note', 'thoughts', 'medication'] });
      db.close();
    })()`);
    const moved = await a.ev<{ results: string[]; data: { profile: unknown; water: { settings: unknown }; journal: { filter: unknown } }; old: unknown[] }>(`(async () => {
      const db = await ${OPEN};
      const results = await (${SPLIT})(db);
      const data = await hp.persist.loadShedData(db);
      const old = [];
      for (const s of ['profile', 'water_settings', 'journal_filter']) old.push((await db.readDoc(s)) ?? null);
      db.close();
      return { results, data, old };
    })()`);
    assert.deepEqual(moved.results, ['moved', 'moved', 'moved']);
    assert.deepEqual(moved.data.profile, JSON.parse(P), 'profile loads back the same');
    assert.deepEqual(moved.data.water.settings, { unit: 'cups', goalFlOz: null, show: true, collapsed: false });
    assert.deepEqual([...moved.data.journal.filter].sort(), ['medication', 'note', 'thoughts']);
    assert.deepEqual(moved.old, [null, null, null], 'old documents removed after the check');

    const b = await browser.newPage();
    const load = `(async () => {
      window.db = await ${OPEN};
      window.data = await hp.persist.loadShedData(db);
      window.heard = [];
      db.onChangedElsewhere(async (stores) => {
        window.data = await hp.persist.loadShedData(db);
        window.heard.push(...stores);
      });
      return window.data.profile;
    })()`;
    assert.deepEqual(await a.ev(load), JSON.parse(P));
    assert.deepEqual(await b.ev(load), JSON.parse(P));

    // Page A changes the age. Page B, still on the old copy, changes the height and collapses water.
    await a.ev(`(async () => hp.persist.saveProfile(db, { ...data.profile, age: 41 }))()`);
    await b.ev(`(async () => {
      await hp.persist.saveProfile(db, { ...data.profile, heightCm: 180 });
      return hp.persist.saveWater(db, { ...data.water, settings: { ...data.water.settings, collapsed: true } });
    })()`);
    const after = await a.ev<{ profile: { age: number; heightCm: number }; water: { settings: { collapsed: boolean } } }>(
      `(async () => { const fresh = await ${OPEN}; const d = await hp.persist.loadShedData(fresh); fresh.close(); return d; })()`
    );
    assert.equal(after.profile.age, 41, "page A's change kept");
    assert.equal(after.profile.heightCm, 180, "page B's change kept");
    assert.equal(after.water.settings.collapsed, true);

    // Each page hears the other's saves, so it can reload.
    for (let i = 0; i < 40; i++) {
      if ((await a.ev<string[]>('window.heard')).includes('profile') && (await b.ev<string[]>('window.heard')).includes('profile')) break;
      await sleep(100);
    }
    assert.ok((await b.ev<string[]>('window.heard')).includes('profile'));
    const aProfile = await a.ev<{ age: number; heightCm: number }>('window.data.profile');
    assert.deepEqual([aProfile.age, aProfile.heightCm], [41, 180], 'page A reloaded both changes');
    const bProfile = await b.ev<{ age: number; heightCm: number }>('window.data.profile');
    assert.deepEqual([bProfile.age, bProfile.heightCm], [41, 180], 'page B reloaded both changes');
  } finally {
    await browser.stop();
  }
});
