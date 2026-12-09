import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ACHIEVEMENTS_STORE,
  ACHIEVEMENT_TOASTS_KEY,
  buildBackup,
  createAchievements,
  createResetPlan,
  readBackup,
  type AchievementsDatabase,
} from '../src/core/index.ts';

const LIST = [
  { id: 'add-food', name: 'First bite', hint: 'Added a food' },
  { id: 'export', name: 'Safe and sound', hint: 'Made a backup' },
];

/** An in-memory stand-in for AppDatabase: object stores by name, plus the meta store. */
function fakeDb(initial: Record<string, unknown[]> = {}) {
  const stores = new Map<string, Map<string, unknown>>();
  for (const [name, items] of Object.entries(initial)) stores.set(name, new Map(items.map((v, i) => [String((v as { id?: string }).id ?? i), v])));
  const meta = new Map<string, unknown>();
  const db = {
    stores,
    meta,
    saves: 0,
    loadCollection: async (store: string) => [...(stores.get(store)?.values() ?? [])],
    saveCollection: async (store: string, items: readonly unknown[], getId: (i: never) => string) => {
      db.saves++;
      stores.set(store, new Map(items.map((i) => [getId(i as never), i])));
      return true;
    },
    readMeta: async (key: string) => meta.get(key),
    writeMeta: async (key: string, value: unknown) => {
      meta.set(key, value);
      return true;
    },
  };
  return db;
}
const asDb = (db: ReturnType<typeof fakeDb>) => db as unknown as AchievementsDatabase;
const fixedNow = () => new Date('2026-12-09T12:00:00.000Z');
const tick = () => new Promise((r) => setTimeout(r, 0));

test('earn saves the id and date once, and repeat calls are ignored', async () => {
  const db = fakeDb();
  const a = createAchievements({ database: asDb(db), list: LIST, now: fixedNow });
  await a.load();
  a.earn('add-food');
  a.earn('add-food');
  assert.deepEqual(a.getState().earned, { 'add-food': '2026-12-09T12:00:00.000Z' });
  assert.equal(db.saves, 1);
  assert.deepEqual([...(db.stores.get(ACHIEVEMENTS_STORE)?.values() ?? [])], [{ id: 'add-food', earnedAt: '2026-12-09T12:00:00.000Z' }]);
  a.earn('not-in-the-list');
  assert.equal(Object.keys(a.getState().earned).length, 1);
});

test('earned achievements survive a restart, and earning again does not rewrite the date', async () => {
  const db = fakeDb();
  const first = createAchievements({ database: asDb(db), list: LIST, now: fixedNow });
  await first.load();
  first.earn('export');
  const second = createAchievements({ database: asDb(db), list: LIST, now: () => new Date('2027-01-01T00:00:00.000Z') });
  await second.load();
  second.earn('export');
  assert.equal(second.getState().earned.export, '2026-12-09T12:00:00.000Z');
  assert.equal(db.saves, 1);
});

test('earn before load finishes is kept and applied after', async () => {
  const a = createAchievements({ database: asDb(fakeDb()), list: LIST, now: fixedNow });
  a.earn('add-food');
  assert.equal(a.getState().ready, false);
  await a.load();
  assert.ok(a.getState().earned['add-food']);
});

test('ids that left the list are removed on load', async () => {
  const db = fakeDb({ [ACHIEVEMENTS_STORE]: [{ id: 'gone', earnedAt: 'x' }, { id: 'export', earnedAt: 'y' }, 'junk'] });
  const a = createAchievements({ database: asDb(db), list: LIST });
  await a.load();
  assert.deepEqual(a.getState().earned, { export: 'y' });
  assert.deepEqual([...db.stores.get(ACHIEVEMENTS_STORE)!.keys()], ['export']);
});

test('the toast shows on earn, clears on dismiss, and stays off when turned off', async () => {
  const db = fakeDb();
  const a = createAchievements({ database: asDb(db), list: LIST });
  await a.load();
  a.earn('add-food');
  assert.equal(a.getState().toast?.id, 'add-food');
  a.dismissToast();
  assert.equal(a.getState().toast, null);
  a.setToasts(false);
  assert.equal(db.meta.get(ACHIEVEMENT_TOASTS_KEY), false);
  a.earn('export');
  assert.equal(a.getState().toast, null);
  assert.ok(a.getState().earned.export);
  const again = createAchievements({ database: asDb(db), list: LIST });
  await again.load();
  assert.equal(again.getState().toasts, false);
});

test('subscribers are told about changes, and can unsubscribe', async () => {
  const a = createAchievements({ database: asDb(fakeDb()), list: LIST });
  let calls = 0;
  const off = a.subscribe(() => calls++);
  await a.load();
  const afterLoad = calls;
  a.earn('add-food');
  assert.ok(calls > afterLoad);
  off();
  const before = calls;
  a.earn('export');
  assert.equal(calls, before);
});

test('a database that fails to load never throws, and earn stays quiet', async () => {
  const db = fakeDb();
  db.loadCollection = async () => {
    throw new Error('boom');
  };
  const a = createAchievements({ database: asDb(db), list: LIST });
  await a.load();
  a.earn('add-food');
  assert.equal(a.getState().ready, false);
});

test('achievements stay out of backups: export has none, and import neither reads nor changes them', async () => {
  const db = fakeDb({ items: [{ id: 'i1', title: 'Old' }] });
  const a = createAchievements({ database: asDb(db), list: LIST, now: fixedNow });
  await a.load();
  a.earn('add-food');
  await tick();

  // An app's exportData reads only its own stores.
  const exportData = () => ({ items: db.stores.get('items') ? [...db.stores.get('items')!.values()] : [] });
  const text = JSON.stringify(buildBackup('shed', 1, exportData()));
  assert.ok(!text.includes('add-food'));
  assert.ok(!text.includes('earnedAt'));
  assert.ok(!text.includes(ACHIEVEMENTS_STORE));

  // A file that carries achievements has no effect: the engine never reads a backup.
  const forged = JSON.stringify(
    buildBackup('shed', 1, { items: [{ id: 'i2', title: 'New' }], achievements: [{ id: 'export', earnedAt: 'z' }] })
  );
  const read = readBackup(forged, 'shed');
  assert.ok(read.ok);
  const imported = (read.data as { items: { id: string; title: string }[] }).items;
  await db.saveCollection('items', imported, (i: { id: string }) => i.id);

  assert.deepEqual([...db.stores.get('items')!.keys()], ['i2']);
  assert.deepEqual(a.getState().earned, { 'add-food': '2026-12-09T12:00:00.000Z' });
  assert.deepEqual([...db.stores.get(ACHIEVEMENTS_STORE)!.keys()], ['add-food']);
});

test('Reset deletes the app database, which holds the achievements store', async () => {
  const deleted: string[] = [];
  (globalThis as { indexedDB?: unknown }).indexedDB = {
    deleteDatabase: (name: string) => {
      deleted.push(name);
      const request: { onsuccess?: () => void } = {};
      queueMicrotask(() => request.onsuccess?.());
      return request;
    },
  };
  try {
    await createResetPlan({ appId: 'shed', basePath: '/shed/' }).extra?.();
  } finally {
    delete (globalThis as { indexedDB?: unknown }).indexedDB;
  }
  assert.deepEqual(deleted, ['shed_data']);
});
