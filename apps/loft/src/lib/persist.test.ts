import assert from 'node:assert/strict';
import test from 'node:test';
import { migrateFromLocalStorage } from '../../../../packages/shared/src/core/migrate.ts';
import { LEGACY_FOLLOWS_KEY, LEGACY_LIBRARY_KEY, LEGACY_VIEW_KEY } from './books.ts';
import { LEGACY_KEY_LIST, copyLegacyData, loadLoftData, saveFollows, saveLibrary, saveView, type LoftDatabase } from './persist.ts';
import { sanitizeView } from './views.ts';

/** An in-memory stand-in for AppDatabase. Collections come back in id order, like IndexedDB. */
class FakeDatabase implements LoftDatabase {
  docs = new Map<string, unknown>();
  collections = new Map<string, Map<string, unknown>>();
  meta = new Map<string, unknown>();
  failSaves = false;
  async loadDoc<T>(store: string) {
    return this.docs.get(store) as T | undefined;
  }
  async loadCollection<T>(store: string) {
    const map = this.collections.get(store) ?? new Map<string, unknown>();
    return [...map.keys()].sort().map((k) => map.get(k) as T);
  }
  async saveDoc(store: string, value: unknown) {
    if (this.failSaves) return false;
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
    if (this.failSaves) return false;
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

const book = (n: number, extra: Record<string, unknown> = {}) => ({
  key: `/works/OL${n}W`,
  title: `Book ${n}`,
  authors: [],
  year: 2000 + n,
  coverId: null,
  editionKey: null,
  isbn: null,
  formats: [],
  subjects: [],
  series: null,
  finished: false,
  rating: null,
  notes: '',
  addedAt: `2026-11-0${n}T00:00:00.000Z`,
  updatedAt: `2026-11-0${n}T00:00:00.000Z`,
  readAt: null,
  ...extra,
});
const follow = (n: number, at: string) => ({ key: `OL${n}A`, name: `Author ${n}`, followedAt: at, seenLatestKey: null });

test('the Readlist loads newest first and followed authors oldest first, whatever order the database returns', async () => {
  const db = new FakeDatabase();
  await saveLibrary(db, [book(1), book(3), book(2)] as never);
  await saveFollows(db, [follow(9, '2026-11-03T00:00:00.000Z'), follow(2, '2026-11-01T00:00:00.000Z'), follow(5, '2026-11-01T00:00:00.000Z')]);
  const data = await loadLoftData(db);
  assert.deepEqual(data.library.map((b) => b.title), ['Book 3', 'Book 2', 'Book 1']);
  assert.deepEqual(data.follows.map((f) => f.key), ['OL2A', 'OL5A', 'OL9A'], 'ties fall back to the key');
});

test('an empty database loads the defaults', async () => {
  const data = await loadLoftData(new FakeDatabase());
  assert.deepEqual(data.library, []);
  assert.deepEqual(data.follows, []);
  assert.deepEqual(data.view, sanitizeView(null));
});

test('the move copies library, follows, and view, removes the old keys, and loads back the same', async () => {
  const db = new FakeDatabase();
  const store = new Map<string, string>([
    [LEGACY_LIBRARY_KEY, JSON.stringify([book(1, { finished: true, rating: 4, readAt: '2026-11-02T00:00:00.000Z' }), book(2)])],
    [LEGACY_FOLLOWS_KEY, JSON.stringify([follow(1, '2026-11-01T00:00:00.000Z')])],
    [LEGACY_VIEW_KEY, JSON.stringify({ readlist: { sort: 'title', filter: 'rated' }, hideFinished: false })],
    ['loft_cache_v1', '{}'],
  ]);
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    removeItem: (k: string) => void store.delete(k),
  } as unknown as Storage;
  const result = await migrateFromLocalStorage({ appId: 'loft', database: db, keys: LEGACY_KEY_LIST, copy: (old) => copyLegacyData(db, old), storage, locks: null });
  assert.equal(result, 'moved');
  assert.deepEqual([...store.keys()], ['loft_cache_v1'], 'only the Open Library cache stays in localStorage');
  const data = await loadLoftData(db);
  assert.equal(data.library.length, 2);
  assert.equal(data.library.find((b) => b.key === '/works/OL1W')?.rating, 4);
  assert.equal(data.follows.length, 1);
  assert.deepEqual(data.view.readlist, { sort: 'title', filter: 'rated' });
  assert.equal(data.view.hideFinished, false);
});

test('copyLegacyData counts what it wrote, skips missing or unreadable keys, and drops junk records', async () => {
  const db = new FakeDatabase();
  const counts = await copyLegacyData(db, {
    [LEGACY_LIBRARY_KEY]: JSON.stringify([book(1), book(1), { nope: true }]),
    [LEGACY_FOLLOWS_KEY]: '{not json',
  });
  assert.deepEqual(counts, { library: 1 });
  assert.equal(db.docs.has('view'), false);
});

test('copyLegacyData throws when a write fails, so the old keys are kept', async () => {
  const db = new FakeDatabase();
  db.failSaves = true;
  await assert.rejects(copyLegacyData(db, { [LEGACY_LIBRARY_KEY]: JSON.stringify([book(1)]) }));
});
