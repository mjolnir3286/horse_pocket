import assert from 'node:assert/strict';
import test from 'node:test';
import { ACHIEVEMENTS_STORE, createAchievements, type AchievementsDatabase } from '../../../../packages/shared/published/0.31.3/src/core/achievements.ts';
import { openAppDatabase } from '../../../../packages/shared/published/0.31.3/src/core/appDatabase.ts';
import {
  ACH,
  ACHIEVEMENTS_STORE_NAME,
  LOGGED_IN_COUNT,
  SHED_ACHIEVEMENTS,
  journalAchievement,
  labelScanAchievement,
  loggedFoodAchievements,
  waterAchievement,
} from './achievements.ts';
import { DB_VERSION, STORES, STORE_NAMES, loadShedData, type ShedDatabase } from './persist.ts';
import { DATA_VERSION, readShedData } from './backup.ts';

test('the list is the approved ten, with unique ids and a name and hint each', () => {
  assert.deepEqual(
    SHED_ACHIEVEMENTS.map((a) => a.name),
    ['First Bite', 'Dear Diary', 'Food Finder', 'Meds Logged', 'Hydrated', 'Label Reader', 'Beep!', 'Planner', 'Plan Followed', 'Logged In']
  );
  assert.equal(new Set(SHED_ACHIEVEMENTS.map((a) => a.id)).size, SHED_ACHIEVEMENTS.length);
  for (const a of SHED_ACHIEVEMENTS) assert.ok(a.name && a.hint, a.id);
  assert.deepEqual([...SHED_ACHIEVEMENTS.map((a) => a.id)].sort(), Object.values(ACH).sort());
});

test('Shed stays neutral about food: nothing in the list is about amounts, goals or weight', () => {
  const text = SHED_ACHIEVEMENTS.map((a) => `${a.name} ${a.hint}`.toLowerCase()).join(' ');
  for (const word of ['calorie', 'goal', 'weight', 'diet', 'streak']) assert.ok(!text.includes(word), word);
});

test('Dear Diary is for a thought, Meds Logged for a medication, and a note earns neither', () => {
  assert.equal(journalAchievement('preset-thoughts'), ACH.dearDiary);
  assert.equal(journalAchievement('preset-medication'), ACH.medsLogged);
  assert.equal(journalAchievement('preset-note'), null);
});

test('Hydrated needs water added, not taken away', () => {
  assert.equal(waterAchievement(8), ACH.hydrated);
  assert.equal(waterAchievement(0), null);
  assert.equal(waterAchievement(-8), null);
});

test('First Bite on a logged food, and Logged In when the log is at or past 30 after the food is logged', () => {
  // Below 30: only First Bite.
  assert.deepEqual(loggedFoodAchievements(0, 1), [ACH.firstBite]);
  assert.deepEqual(loggedFoodAchievements(5, 1), [ACH.firstBite]);
  assert.deepEqual(loggedFoodAchievements(LOGGED_IN_COUNT - 2, 1), [ACH.firstBite]);
  // Crossing to 30 (one food, or several at once).
  assert.deepEqual(loggedFoodAchievements(LOGGED_IN_COUNT - 1, 1), [ACH.firstBite, ACH.loggedIn]);
  assert.deepEqual(loggedFoodAchievements(LOGGED_IN_COUNT - 2, 3), [ACH.firstBite, ACH.loggedIn]);
  // Already at or past 30 (an existing user): the next logged food earns it.
  assert.deepEqual(loggedFoodAchievements(LOGGED_IN_COUNT, 1), [ACH.firstBite, ACH.loggedIn]);
  assert.deepEqual(loggedFoodAchievements(45, 1), [ACH.firstBite, ACH.loggedIn]);
  assert.deepEqual(loggedFoodAchievements(45, 4), [ACH.firstBite, ACH.loggedIn]);
  // Nothing logged (a load or a backup import logs no food): nothing is earned, whatever the count.
  assert.deepEqual(loggedFoodAchievements(0, 0), []);
  assert.deepEqual(loggedFoodAchievements(40, 0), []);
  assert.deepEqual(loggedFoodAchievements(45, -1), []);
});

test('Label Reader needs the scan to find at least one value', () => {
  assert.equal(labelScanAchievement(3), ACH.labelReader);
  assert.equal(labelScanAchievement(0), null);
});

function fakeAchievementDb() {
  const store = new Map<string, unknown>();
  const meta = new Map<string, unknown>();
  const db: AchievementsDatabase = {
    loadCollection: async <T>() => [...store.values()] as T[],
    saveCollection: async <T>(_s: string, items: readonly T[], getId: (i: T) => string) => {
      store.clear();
      for (const i of items) store.set(getId(i), i);
      return true;
    },
    readMeta: async (k: string) => meta.get(k),
    writeMeta: async (k: string, v: unknown) => {
      meta.set(k, v);
      return true;
    },
  };
  return { db, store };
}

test('every achievement can be earned once through the shared engine, and an existing user starts with none', async () => {
  const { db, store } = fakeAchievementDb();
  const a = createAchievements({ database: db, list: SHED_ACHIEVEMENTS });
  await a.load();
  assert.deepEqual(a.getState().earned, {});
  for (const id of Object.values(ACH)) a.earn(id);
  for (const id of Object.values(ACH)) a.earn(id); // repeats are ignored
  assert.equal(Object.keys(a.getState().earned).length, SHED_ACHIEVEMENTS.length);
  assert.equal(store.size, SHED_ACHIEVEMENTS.length);
});

test('Shed uses the shared store name', () => {
  assert.equal(ACHIEVEMENTS_STORE_NAME, ACHIEVEMENTS_STORE);
  assert.ok(STORE_NAMES.includes(ACHIEVEMENTS_STORE));
});

/** A tiny IndexedDB stand-in: databases with a version and named stores. Upgrades keep what is already there. */
function installFakeIndexedDb(existing: { name: string; version: number; stores: Record<string, Record<string, unknown>> }) {
  const dbs = new Map<string, { version: number; stores: Map<string, Map<string, unknown>> }>();
  dbs.set(existing.name, {
    version: existing.version,
    stores: new Map(Object.entries(existing.stores).map(([k, v]) => [k, new Map(Object.entries(v))])),
  });
  (globalThis as { indexedDB?: unknown }).indexedDB = {
    open(name: string, version: number) {
      const req: { result?: unknown; onsuccess?: () => void; onupgradeneeded?: () => void; onerror?: () => void } = {};
      queueMicrotask(() => {
        let rec = dbs.get(name);
        const old = rec?.version ?? 0;
        if (!rec) {
          rec = { version: 0, stores: new Map() };
          dbs.set(name, rec);
        }
        const target = rec;
        req.result = {
          objectStoreNames: { contains: (n: string) => target.stores.has(n) },
          createObjectStore: (n: string) => void target.stores.set(n, new Map()),
          close() {},
        };
        if (version > old) {
          target.version = version;
          req.onupgradeneeded?.();
        }
        req.onsuccess?.();
      });
      return req;
    },
  };
  return dbs;
}

test('upgrading Shed from database version 2 to 3 adds the meals store and keeps every saved record (#444)', async () => {
  assert.equal(DB_VERSION, 4);
  const v2Stores = Object.fromEntries(Object.values(STORES).filter((s) => s !== STORES.meals).map((s) => [s, {}])) as Record<string, Record<string, unknown>>;
  v2Stores[STORES.foods] = { f1: { id: 'f1', name: 'Apple' } };
  v2Stores[STORES.log] = { l1: { id: 'l1', name: 'Apple' }, l2: { id: 'l2', name: 'Apple' } };
  v2Stores[ACHIEVEMENTS_STORE] = { first: { id: 'first' } };
  const dbs = installFakeIndexedDb({ name: 'shed_data', version: 2, stores: { _meta: {}, ...v2Stores } });
  try {
    const db = await openAppDatabase({ appId: 'shed', stores: STORE_NAMES, version: DB_VERSION });
    const rec = dbs.get('shed_data')!;
    assert.equal(rec.version, 4);
    assert.ok(rec.stores.has(STORES.meals), 'the meals store was created');
    assert.equal(rec.stores.get(STORES.meals)!.size, 0);
    assert.ok(rec.stores.has(ACHIEVEMENTS_STORE), 'the achievements store is kept');
    assert.deepEqual([...rec.stores.get(STORES.foods)!.keys()], ['f1']);
    assert.deepEqual([...rec.stores.get(STORES.log)!.keys()], ['l1', 'l2']);
    for (const s of Object.values(STORES)) assert.ok(rec.stores.has(s), s);
    assert.ok(db.stores.includes(ACHIEVEMENTS_STORE));
    db.close(); // closes the cross-tab channel so Node can exit
  } finally {
    delete (globalThis as { indexedDB?: unknown }).indexedDB;
  }
});

test('a fresh install at version 4 gets every store, achievements and meals included', async () => {
  const dbs = installFakeIndexedDb({ name: 'other', version: 1, stores: {} });
  try {
    (await openAppDatabase({ appId: 'shed', stores: STORE_NAMES, version: DB_VERSION })).close();
    const rec = dbs.get('shed_data')!;
    assert.equal(rec.version, 4);
    for (const s of STORE_NAMES) assert.ok(rec.stores.has(s), s);
  } finally {
    delete (globalThis as { indexedDB?: unknown }).indexedDB;
  }
});

test('achievements are not in a backup: the loaded data has no such field, and an import ignores one', async () => {
  const empty = new Map<string, unknown>();
  const db: ShedDatabase = {
    loadDoc: async () => undefined,
    loadCollection: async <T>(store: string) => {
      assert.notEqual(store, ACHIEVEMENTS_STORE, 'loading app data must not read the achievements store');
      return [...empty.values()] as T[];
    },
    saveDoc: async () => true,
    loadFields: async () => ({}),
    saveFields: async () => true,
    saveCollection: async () => true,
  };
  const data = await loadShedData(db);
  assert.ok(!('achievements' in data));
  const forged = { ...data, achievements: [{ id: ACH.firstBite, earnedAt: '2026-01-01T00:00:00.000Z' }] };
  const read = readShedData(forged);
  assert.ok(read);
  assert.ok(!('achievements' in read));
  assert.ok(DATA_VERSION >= 1);
});
