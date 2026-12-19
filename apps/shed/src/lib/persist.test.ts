import assert from 'node:assert/strict';
import test from 'node:test';
import { migrateFromLocalStorage, MIGRATION_FLAG } from '../../../../packages/shared/src/core/migrate.ts';
import { copyLegacyData, LEGACY_KEY_LIST, loadShedData, saveFoods, saveJournal, saveLog, saveWater, type ShedDatabase } from './persist.ts';
import { LEGACY_KEYS, type FoodItem, type LogEntry } from './storage.ts';
import { emptyNutrients } from './nutrition.ts';
import { emptyJournal } from './journal.ts';

/** An in-memory stand-in for AppDatabase. Collections come back in id order, like IndexedDB. */
class FakeDatabase implements ShedDatabase {
  docs = new Map<string, unknown>();
  collections = new Map<string, Map<string, unknown>>();
  meta = new Map<string, unknown>();
  async loadDoc<T>(store: string) {
    return this.docs.get(store) as T | undefined;
  }
  async loadCollection<T>(store: string) {
    const map = this.collections.get(store) ?? new Map<string, unknown>();
    return [...map.keys()].sort().map((k) => map.get(k) as T);
  }
  async saveDoc(store: string, value: unknown) {
    this.docs.set(store, structuredClone(value));
    return true;
  }
  /** Field records by store, as `saveFields` writes them. */
  fields = new Map<string, Map<string, unknown>>();
  async loadFields(store: string) {
    const out = Object.fromEntries(this.fields.get(store) ?? []);
    if (this.docs.has(store)) out.doc = this.docs.get(store);
    return structuredClone(out);
  }
  async saveFields(store: string, fields: Readonly<Record<string, unknown>>) {
    if ('failSaves' in this && (this as { failSaves: boolean }).failSaves) return false;
    this.fields.set(store, new Map(Object.entries(structuredClone(fields))));
    return true;
  }
  async saveCollection<T>(store: string, items: readonly T[], getId: (item: T) => string) {
    this.collections.set(store, new Map(items.map((i) => [getId(i), structuredClone(i)])));
    return true;
  }
  async readMeta(key: string) {
    return this.meta.get(key);
  }
  async writeMeta(key: string, value: unknown) {
    this.meta.set(key, value);
    return true;
  }
  async countRecords(store: string) {
    return this.docs.has(store) ? 1 : (this.collections.get(store)?.size ?? 0);
  }
}

const fakeStorage = (initial: Record<string, string>) => {
  const store = new Map(Object.entries(initial));
  return {
    store,
    storage: {
      getItem: (k: string) => store.get(k) ?? null,
      removeItem: (k: string) => void store.delete(k),
    } as unknown as Storage,
  };
};

const food = (id: string, name: string, createdAt: string): FoodItem => ({
  id,
  name,
  servingSize: '',
  servingGrams: null,
  servingsPerContainer: null,
  per: emptyNutrients(),
  createdAt,
  lastUsedAt: createdAt,
});

const entry = (id: string, createdAt: string): LogEntry => ({
  id,
  date: '2026-12-01',
  meal: 'lunch',
  foodId: null,
  name: 'Soup',
  servings: 1,
  amountText: '',
  nutrients: emptyNutrients(),
  createdAt,
});

test('lists come back in a stable order even though the database returns them by id', async () => {
  const db = new FakeDatabase();
  await saveFoods(db, [food('b', 'Rice', '2026-12-02T10:00:00.000Z'), food('z', 'Beans', '2026-12-03T10:00:00.000Z'), food('a', 'Oats', '2026-12-01T10:00:00.000Z')]);
  await saveLog(db, [entry('z', '2026-12-01T09:00:00.000Z'), entry('a', '2026-12-01T10:00:00.000Z'), entry('m', '2026-12-01T10:00:00.000Z')]);
  const data = await loadShedData(db);
  assert.deepEqual(data.foods.map((f) => f.id), ['z', 'b', 'a']); // newest first, like a newly saved food
  assert.deepEqual(data.log.map((e) => e.id), ['z', 'a', 'm']); // oldest first, ties by id
});

test('water and the journal are saved as records plus their settings and load back whole', async () => {
  const db = new FakeDatabase();
  await saveWater(db, { settings: { unit: 'floz', goalFlOz: 64, show: true, collapsed: true }, days: [{ date: '2026-12-02', flOz: 16 }, { date: '2026-12-01', flOz: 8 }] });
  await saveJournal(db, { ...emptyJournal(), filter: ['note'] });
  const data = await loadShedData(db);
  assert.equal(data.water.settings.unit, 'floz');
  assert.deepEqual(data.water.days.map((d) => d.date), ['2026-12-01', '2026-12-02']);
  assert.deepEqual(data.journal.filter, ['note']);
});

test('the move copies every old key, rebuilt and counted, then removes them', async () => {
  const db = new FakeDatabase();
  const { store, storage } = fakeStorage({
    [LEGACY_KEYS.profile]: JSON.stringify({ units: 'metric', age: 40, evil: 1 }),
    [LEGACY_KEYS.foods]: JSON.stringify([food('f1', 'Oats', '2026-12-01T00:00:00.000Z'), { id: 'f1', name: 'Oats again' }, { name: '' }]),
    [LEGACY_KEYS.log]: JSON.stringify([entry('e1', '2026-12-01T00:00:00.000Z')]),
    [LEGACY_KEYS.water]: JSON.stringify({ settings: { unit: 'floz' }, days: [{ date: '2026-12-01', flOz: 8 }] }),
    [LEGACY_KEYS.journal]: 'not json',
    shed_add_button_v1: '{"x":1,"y":0}',
  });
  const result = await migrateFromLocalStorage({
    appId: 'shed',
    database: db,
    keys: LEGACY_KEY_LIST,
    copy: (old) => copyLegacyData(db, old),
    storage,
    locks: null,
  });
  assert.equal(result, 'moved');
  const data = await loadShedData(db);
  assert.equal(data.profile.units, 'metric');
  assert.equal(Object.hasOwn(data.profile, 'evil'), false);
  assert.deepEqual(data.foods.map((f) => f.name), ['Oats again']); // a repeated id keeps the later one
  assert.equal(data.log.length, 1);
  assert.equal(data.water.days.length, 1);
  assert.deepEqual(data.journal, emptyJournal()); // unreadable text moves nothing
  assert.equal(db.meta.get(MIGRATION_FLAG), true);
  assert.deepEqual([...store.keys()], ['shed_add_button_v1']); // the device preference stays
});

test('a failed write stops the move and keeps the old keys', async () => {
  const db = new FakeDatabase();
  db.saveCollection = async () => false;
  const { store, storage } = fakeStorage({ [LEGACY_KEYS.log]: JSON.stringify([entry('e1', '2026-12-01T00:00:00.000Z')]) });
  const result = await migrateFromLocalStorage({
    appId: 'shed',
    database: db,
    keys: LEGACY_KEY_LIST,
    copy: (old) => copyLegacyData(db, old),
    storage,
    locks: null,
  });
  assert.equal(result, 'failed');
  assert.equal(store.has(LEGACY_KEYS.log), true);
  assert.equal(db.meta.has(MIGRATION_FLAG), false);
});
