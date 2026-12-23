import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addItemsToLists, buildListFile, createList, parseSharedListImport, removeItemsFromAllLists, type NamedList } from '@hp/shared/lists';
// The shared backup reader and writer, by path: the package entry also loads React, which these Node tests don't need.
import { buildBackup, readBackup } from '../../../../packages/shared/published/0.31.0/src/core/backup/format.ts';
import { MAX_FOLLOWS, mergeImportedWatchlist, parseSharedTitle, planListRemoval, planListsRemoval, listsHolding, toSharedTitle, WATCHLIST_LIST_TYPE, type SharedTitle } from './lists.ts';
import { DATA_VERSION, buildCouchData, readCouchData } from './backup.ts';
import { loadCouchLists, saveFollows, saveLists, STORES, type CouchDatabase } from './persist.ts';
import { captureMemberships, restoreMemberships, restoreWatchlistFollows } from '../lib/undo.ts';
import type { FollowedTitle } from './follows.ts';

const follow = (n: number, extra: Partial<FollowedTitle> = {}): FollowedTitle => ({
  key: `tv-${n}`,
  mediaType: 'tv',
  tmdbId: n,
  tvmazeId: n + 100,
  title: `Show ${n}`,
  year: '2020',
  posterPath: `/p${n}.jpg`,
  followedAt: `2026-01-0${n}T00:00:00.000Z`,
  lastNotifiedEpisodeId: 7,
  lastNotifiedAirstamp: '2026-01-01T00:00:00Z',
  ...extra,
});
const list = (id: string, name: string, itemIds: string[]): NamedList => ({ id, name, itemIds });

function fakeDatabase() {
  const collections = new Map<string, unknown[]>();
  const fields = new Map<string, Record<string, unknown>>();
  const db: CouchDatabase = {
    loadDoc: async () => undefined,
    loadCollection: async <T>(store: string) => (collections.get(store) ?? []) as T[],
    saveDoc: async () => true,
    loadFields: async (store) => structuredClone(fields.get(store) ?? {}),
    saveFields: async (store, value) => (fields.set(store, structuredClone({ ...value })), true),
    saveCollection: async <T>(store: string, items: readonly T[]) => (collections.set(store, structuredClone([...items])), true),
  };
  return { db, fields };
}

test('lists are saved in order and reloaded', async () => {
  const { db } = fakeDatabase();
  await saveFollows(db, [follow(1), follow(2)]);
  const lists = [list('z', 'Date night', ['tv-2', 'tv-1']), list('a', 'Kids', [])];
  await saveLists(db, lists);
  assert.deepEqual((await loadCouchLists(db)).lists, lists);
});

test('damaged saved lists are cleaned on load', async () => {
  const { db, fields } = fakeDatabase();
  await saveFollows(db, [follow(1)]);
  fields.set(STORES.lists, { lists: [list('a', '  Date   night ', ['tv-1', 'tv-1', 'gone']), { id: 'b' }, list('all', 'All', []), 'junk'] });
  assert.deepEqual((await loadCouchLists(db)).lists, [list('a', 'Date night', ['tv-1'])]);
});

const exportData = (follows: FollowedTitle[], lists: NamedList[]) =>
  buildCouchData({ follows, lists, followedLeadNames: [], lastCheckedAt: null, watched: {}, welcomeDismissed: true, discoverTypeFilter: 'all', hideWatched: false, myServices: [] });

test('a full backup round-trips lists', () => {
  const lists = [list('a', 'Date night', ['tv-1'])];
  const text = JSON.stringify(buildBackup('couch', DATA_VERSION, exportData([follow(1)], lists), new Date('2026-12-23T00:00:00Z')));
  const read = readBackup(text, 'couch', 'Couch');
  assert.ok(read.ok);
  if (!read.ok) return;
  const parsed = readCouchData(read.data);
  assert.ok(parsed.ok);
  if (parsed.ok) assert.deepEqual(parsed.data.watchlist.lists, lists);
});

test('an older backup without lists imports with none', () => {
  const data = structuredClone(exportData([follow(1)], [])) as unknown as { watchlist: Record<string, unknown> };
  delete data.watchlist.lists;
  const parsed = readCouchData(data);
  assert.ok(parsed.ok);
  if (parsed.ok) assert.deepEqual(parsed.data.watchlist.lists, []);
});

test('removing from one list keeps a title that is on another', () => {
  const lists = [list('a', 'A', ['tv-1', 'tv-2']), list('b', 'B', ['tv-2'])];
  const plan = planListRemoval([follow(1), follow(2)], lists, 'a', ['tv-2']);
  assert.deepEqual(plan.removed.follows, []);
  assert.deepEqual(plan.lists, [list('a', 'A', ['tv-1']), list('b', 'B', ['tv-2'])]);
  assert.deepEqual(restoreMemberships(plan.lists, plan.memberships), lists);
});

test('a title left on no list leaves the Watchlist, and Undo restores both', () => {
  const follows = [follow(1), follow(2), follow(3)];
  const lists = [list('a', 'A', ['tv-1', 'tv-2', 'tv-3']), list('b', 'B', ['tv-2'])];
  const plan = planListRemoval(follows, lists, 'a', ['tv-1', 'tv-2']);
  assert.deepEqual(plan.removed.follows.map((f) => f.item.key), ['tv-1']);
  const left = follows.filter((f) => f.key !== 'tv-1');
  assert.deepEqual(restoreWatchlistFollows(left, plan.removed), follows);
  assert.deepEqual(restoreMemberships(plan.lists, plan.memberships), lists);
});

test('removing from the whole Watchlist takes a title off every list, and Undo puts it back', () => {
  const lists = [list('a', 'A', ['tv-2', 'tv-1']), list('b', 'B', ['tv-1'])];
  const memberships = captureMemberships(lists, ['tv-1']);
  const after = removeItemsFromAllLists(lists, ['tv-1']);
  assert.deepEqual(after, [list('a', 'A', ['tv-2']), list('b', 'B', [])]);
  assert.deepEqual(restoreMemberships(after, memberships), lists);
  // A list made since the removal is left alone, and a deleted one stays deleted.
  const changed = [after[1], list('c', 'C', [])];
  assert.deepEqual(restoreMemberships(changed, memberships), [list('b', 'B', ['tv-1']), list('c', 'C', [])]);
});

const fileFor = (items: readonly SharedTitle[], name = 'Date night') =>
  JSON.stringify(buildListFile({ app: 'couch', listType: WATCHLIST_LIST_TYPE, name, items }));
const parse = (text: string) =>
  parseSharedListImport(text, { app: 'couch', appName: 'Couch', listType: WATCHLIST_LIST_TYPE, parseItem: parseSharedTitle });

test('a list file carries the titles only, with no watched marks or follow dates', () => {
  const shared = toSharedTitle(follow(1, { releaseDate: '2020-05-01', untracked: true }));
  assert.deepEqual(Object.keys(shared).sort(), ['mediaType', 'posterPath', 'releaseDate', 'title', 'tmdbId', 'tvmazeId', 'year']);
  assert.doesNotMatch(fileFor([shared]), /watched|rating|followedAt|lastNotified|lastStatus/i);
});

test('personal or unknown fields in a file are dropped, and unusable entries are skipped', () => {
  const result = parse(
    fileFor([
      { ...toSharedTitle(follow(1)), watched: true, rating: 5, followedAt: 'x', posterPath: 'https://example.com/x.jpg' } as unknown as SharedTitle,
      { mediaType: 'tv', title: 'No id' } as unknown as SharedTitle,
    ])
  );
  assert.ok(result.ok);
  if (result.ok) assert.deepEqual(result.list.items, [{ ...toSharedTitle(follow(1)), releaseDate: null, posterPath: null }]);
});

test('a full backup is not a list file', () => {
  assert.equal(parse(JSON.stringify(buildBackup('couch', DATA_VERSION, exportData([follow(1)], []), new Date()))).ok, false);
});

test('import merges into a same-named list without duplicating or touching anything else', () => {
  const mine = follow(1);
  // Followed from Upcoming, so it has a TVmaze id only.
  const upcoming = follow(2, { key: 'tvmaze-102', tmdbId: null });
  const lists = [list('a', 'date night', ['tv-1']), list('b', 'Other', ['tv-1'])];
  const items = [mine, follow(2), follow(3), follow(3)].map(toSharedTitle);
  const merged = mergeImportedWatchlist([mine, upcoming], lists, { name: 'Date Night', items }, new Date('2026-12-23T00:00:00Z'));
  assert.deepEqual(merged.added.map((f) => f.key), ['tv-3']);
  assert.deepEqual(merged.follows.map((f) => f.key), ['tv-3', 'tv-1', 'tvmaze-102']);
  assert.equal(merged.follows[1], mine);
  assert.equal(merged.added[0].lastNotifiedEpisodeId, null);
  assert.deepEqual(merged.lists, [list('a', 'date night', ['tv-1', 'tvmaze-102', 'tv-3']), lists[1]]);
});

test('import makes a new list in file order, and a movie never matches a show with the same number', () => {
  const movie: SharedTitle = { ...toSharedTitle(follow(1)), mediaType: 'movie', tvmazeId: null, title: 'Film' };
  const merged = mergeImportedWatchlist([follow(1)], [], { name: 'New', items: [movie, toSharedTitle(follow(2))] });
  assert.deepEqual(merged.added.map((f) => f.key), ['movie-1', 'tv-2']);
  assert.ok(merged.added[0].followedAt > merged.added[1].followedAt);
  assert.deepEqual(merged.lists.map((l) => [l.name, l.itemIds]), [['New', ['movie-1', 'tv-2']]]);
});

test('import never takes the Watchlist past what a backup accepts', () => {
  const full = Array.from({ length: MAX_FOLLOWS }, (_, i) => follow(1, { key: `tv-${i + 1}`, tmdbId: i + 1, tvmazeId: null }));
  const extra = { ...toSharedTitle(full[0]), tmdbId: MAX_FOLLOWS + 1, tvmazeId: null };
  const merged = mergeImportedWatchlist(full, [], { name: 'Big', items: [toSharedTitle(full[0]), extra] });
  assert.equal(merged.follows.length, MAX_FOLLOWS);
  assert.deepEqual(merged.lists[0].itemIds, ['tv-1']);
});

test('adding to lists does not duplicate', () => {
  const made = createList([], 'A', { id: 'a', itemIds: ['tv-1'] });
  assert.deepEqual(addItemsToLists(made!.lists, ['a'], ['tv-1', 'tv-2'])[0].itemIds, ['tv-1', 'tv-2']);
});

test('removing from several lists leaves the Watchlist only for titles left on no list, and Undo restores both', () => {
  const follows = [follow(1), follow(2), follow(3)];
  const lists = [list('a', 'A', ['tv-1', 'tv-2']), list('b', 'B', ['tv-2', 'tv-3']), list('c', 'C', ['tv-3'])];
  const plan = planListsRemoval(follows, lists, ['a', 'b'], ['tv-1', 'tv-2', 'tv-3']);
  assert.deepEqual(plan.lists, [list('a', 'A', []), list('b', 'B', []), list('c', 'C', ['tv-3'])]);
  assert.deepEqual(plan.removed.follows.map((f) => f.item.key), ['tv-1', 'tv-2']);
  assert.deepEqual(restoreMemberships(plan.lists, plan.memberships), lists);
  // A title on none of the chosen lists stays on the Watchlist.
  const untouched = planListsRemoval(follows, lists, ['a'], ['tv-3']);
  assert.deepEqual(untouched.removed.follows, []);
  assert.deepEqual(listsHolding(lists, ['tv-3']).map((l) => l.id), ['b', 'c']);
});
