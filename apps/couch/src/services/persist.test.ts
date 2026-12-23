import assert from 'node:assert/strict';
import test from 'node:test';
import { migrateFromLocalStorage } from '../../../../packages/shared/src/core/migrate.ts';
import { LEGACY_KEY_LIST, copyLegacyData, loadCouchLists, saveAlerts, saveFollows, saveLeadNames, saveWatched, type CouchDatabase } from './persist.ts';

/** An in-memory stand-in for AppDatabase. Collections come back in id order, like IndexedDB. */
class FakeDatabase implements CouchDatabase {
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

const follow = (n: number, at: string) => ({
  key: `tv-${n}`,
  mediaType: 'tv' as const,
  tmdbId: n,
  tvmazeId: null,
  title: `Show ${n}`,
  year: null,
  posterPath: null,
  followedAt: at,
  lastNotifiedEpisodeId: null,
  lastNotifiedAirstamp: null,
});
const alert = (n: number, at: string) => ({
  id: `a${n}`,
  followKey: 'tv-1',
  showTitle: 'Show 1',
  season: 1,
  episode: n,
  episodeTitle: `Ep ${n}`,
  airdate: null,
  network: null,
  detectedAt: at,
});
const watchedEntry = (key: string) => ({
  key,
  mediaType: 'tv' as const,
  tmdbId: 1,
  tvmazeId: null,
  title: 'Show',
  year: null,
  posterPath: null,
  allAiredAt: null,
  episodes: { '10': true },
  updatedAt: '2026-11-01T00:00:00.000Z',
});

test('follows and alerts load newest first, whatever order the database returns', async () => {
  const db = new FakeDatabase();
  await saveFollows(db, [follow(1, '2026-11-01T00:00:00.000Z'), follow(2, '2026-11-03T00:00:00.000Z'), follow(3, '2026-11-03T00:00:00.000Z')]);
  await saveAlerts(db, [alert(1, '2026-11-01T00:00:00.000Z'), alert(2, '2026-11-02T00:00:00.000Z')]);
  const lists = await loadCouchLists(db);
  assert.deepEqual(lists.follows.map((f) => f.key), ['tv-2', 'tv-3', 'tv-1'], 'ties fall back to the key');
  assert.deepEqual(lists.alerts.map((a) => a.id), ['a2', 'a1']);
});

test('an empty database loads empty lists', async () => {
  assert.deepEqual(await loadCouchLists(new FakeDatabase()), { follows: [], lists: [], alerts: [], watched: {}, followedLeadNames: [] });
});

test('watched marks and lead names round-trip', async () => {
  const db = new FakeDatabase();
  await saveWatched(db, { 'tv-1': watchedEntry('tv-1') });
  await saveLeadNames(db, ['Ann', 'Bob']);
  const lists = await loadCouchLists(db);
  assert.deepEqual(Object.keys(lists.watched), ['tv-1']);
  assert.deepEqual(lists.followedLeadNames, ['Ann', 'Bob']);
});

test('the move copies everything, removes the old and dead keys, and keeps the small settings', async () => {
  const db = new FakeDatabase();
  const store = new Map<string, string>([
    ['couch_follows_v1', JSON.stringify([follow(1, '2026-11-01T00:00:00.000Z')])],
    ['couch_alerts_v1', JSON.stringify([alert(1, '2026-11-01T00:00:00.000Z')])],
    ['couch_watched_v1', JSON.stringify({ 'tv-1': watchedEntry('tv-1') })],
    ['horse_pocket_followed_leads_v1', JSON.stringify(['Ann'])],
    ['horse_pocket_upcoming_status_v1', '"followed"'],
    ['horse_pocket_premium_preview_v1', 'true'],
    ['couch_hide_watched_v1', 'true'],
    ['horse_pocket_upcoming_sort_v1', '"date-soonest"'],
    ['couch_last_episode_check_v1', '2026-11-01T00:00:00.000Z'],
  ]);
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    removeItem: (k: string) => void store.delete(k),
  } as unknown as Storage;
  const result = await migrateFromLocalStorage({ appId: 'couch', database: db, keys: LEGACY_KEY_LIST, copy: (old) => copyLegacyData(db, old), storage, locks: null });
  assert.equal(result, 'moved');
  assert.deepEqual([...store.keys()].sort(), ['couch_hide_watched_v1', 'couch_last_episode_check_v1', 'horse_pocket_upcoming_sort_v1']);
  const lists = await loadCouchLists(db);
  assert.equal(lists.follows.length, 1);
  assert.equal(lists.alerts.length, 1);
  assert.equal(Object.keys(lists.watched).length, 1);
  assert.deepEqual(lists.followedLeadNames, ['Ann']);
});

test('copyLegacyData counts what it wrote, skips unreadable keys, and drops junk and duplicates', async () => {
  const db = new FakeDatabase();
  const counts = await copyLegacyData(db, {
    couch_follows_v1: JSON.stringify([follow(1, '2026-11-01T00:00:00.000Z'), follow(1, '2026-11-02T00:00:00.000Z'), { nope: true }, { key: '__proto__', title: 'x' }]),
    couch_alerts_v1: '{not json',
    horse_pocket_followed_leads_v1: JSON.stringify(['Ann', 7, null]),
  });
  assert.deepEqual(counts, { follows: 1, leads: 1 });
  assert.deepEqual(await db.loadDoc('leads'), { names: ['Ann'] });
});

test('copyLegacyData keeps a follow that an old version saved with a missing media type or date', async () => {
  const db = new FakeDatabase();
  const counts = await copyLegacyData(db, { couch_follows_v1: JSON.stringify([{ key: 'movie-5', title: 'Film' }]) });
  assert.deepEqual(counts, { follows: 1 });
  const lists = await loadCouchLists(db);
  assert.equal(lists.follows[0].mediaType, 'movie');
});

test('copyLegacyData throws when a write fails, so the old keys are kept', async () => {
  const db = new FakeDatabase();
  db.failSaves = true;
  await assert.rejects(copyLegacyData(db, { couch_follows_v1: JSON.stringify([follow(1, '2026-11-01T00:00:00.000Z')]) }));
});
