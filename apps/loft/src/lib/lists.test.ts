import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addItemsToLists, buildListFile, createList, parseSharedListImport, removeItemsFromAllLists, type NamedList } from '@hp/shared/lists';
// The shared backup reader and writer, by path: the package entry also loads React, which these Node tests don't need.
import { buildBackup, readBackup } from '../../../../packages/shared/published/0.31.3/src/core/backup/format.ts';
import { LIMITS, type LibraryItem } from './books.ts';
import { READLIST_LIST_TYPE, readLoftBackup, listsHolding, mergeImportedReadlist, parseSharedBook, planListRemoval, planListsRemoval, toSharedBook, type SharedBook } from './lists.ts';
import { loadLoftData, saveLibrary, saveLists, STORES, type LoftDatabase } from './persist.ts';
import { captureMemberships, restoreMemberships, restoreReadlistBooks } from './undo.ts';

const book = (n: number, extra: Partial<LibraryItem> = {}): LibraryItem => ({
  key: `/works/OL${n}W`,
  title: `Book ${n}`,
  authors: [{ key: `OL${n}A`, name: `Author ${n}` }],
  year: 2000 + n,
  coverId: n,
  editionKey: null,
  isbn: null,
  formats: [],
  subjects: [],
  series: null,
  finished: false,
  rating: null,
  notes: '',
  addedAt: `2026-01-0${n}T00:00:00.000Z`,
  updatedAt: `2026-01-0${n}T00:00:00.000Z`,
  readAt: null,
  ...extra,
});
const list = (id: string, name: string, itemIds: string[]): NamedList => ({ id, name, itemIds });

function fakeDatabase() {
  const collections = new Map<string, unknown[]>();
  const fields = new Map<string, Record<string, unknown>>();
  const db: LoftDatabase = {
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
  await saveLibrary(db, [book(1), book(2)]);
  const lists = [list('z', 'Book club', [book(2).key, book(1).key]), list('a', 'Kids', [])];
  await saveLists(db, lists);
  assert.deepEqual((await loadLoftData(db)).lists, lists);
});

test('damaged saved lists are cleaned on load', async () => {
  const { db, fields } = fakeDatabase();
  await saveLibrary(db, [book(1)]);
  fields.set(STORES.lists, { lists: [list('a', '  Book   club ', [book(1).key, book(1).key, '/works/OL99W']), { id: 'b' }, list('all', 'All', []), 'junk'] });
  assert.deepEqual((await loadLoftData(db)).lists, [list('a', 'Book club', [book(1).key])]);
});

test('a database from before lists loads with no lists, and keeps its books', async () => {
  const { db } = fakeDatabase();
  await saveLibrary(db, [book(1)]);
  const data = await loadLoftData(db);
  assert.deepEqual(data.lists, []);
  assert.deepEqual(data.library.map((b) => b.key), [book(1).key]);
});

test('a full backup round-trips lists', () => {
  const lists = [list('a', 'Book club', [book(1).key])];
  const text = JSON.stringify(buildBackup('loft', 2, { library: [book(1)], follows: [], view: {}, lists }, new Date('2026-12-23T00:00:00Z')));
  const read = readBackup(text, 'loft', 'Loft');
  assert.ok(read.ok);
  if (!read.ok) return;
  assert.deepEqual(readLoftBackup(read.data)?.lists, lists);
});

test('an older backup without lists imports with none, and list ids with no saved book are dropped', () => {
  assert.deepEqual(readLoftBackup({ library: [book(1)], follows: [] })?.lists, []);
  assert.deepEqual(readLoftBackup({ library: [book(1)], lists: [list('a', 'A', [book(1).key, book(2).key])] })?.lists, [list('a', 'A', [book(1).key])]);
});

test('removing from one list keeps a book that is on another', () => {
  const lists = [list('a', 'A', [book(1).key, book(2).key]), list('b', 'B', [book(2).key])];
  const plan = planListRemoval([book(1), book(2)], lists, 'a', [book(2).key]);
  assert.deepEqual(plan.removed.books, []);
  assert.deepEqual(plan.lists, [list('a', 'A', [book(1).key]), list('b', 'B', [book(2).key])]);
  assert.deepEqual(restoreMemberships(plan.lists, plan.memberships), lists);
});

test('a book left on no list leaves the Readlist, and Undo restores both', () => {
  const library = [book(1), book(2), book(3)];
  const lists = [list('a', 'A', [book(1).key, book(2).key, book(3).key]), list('b', 'B', [book(2).key])];
  const plan = planListRemoval(library, lists, 'a', [book(1).key, book(2).key]);
  assert.deepEqual(plan.removed.books.map((b) => b.item.key), [book(1).key]);
  const left = library.filter((b) => b.key !== book(1).key);
  assert.deepEqual(restoreReadlistBooks(left, plan.removed), library);
  assert.deepEqual(restoreMemberships(plan.lists, plan.memberships), lists);
});

test('removing from the whole Readlist takes a book off every list, and Undo puts it back', () => {
  const lists = [list('a', 'A', [book(2).key, book(1).key]), list('b', 'B', [book(1).key])];
  const memberships = captureMemberships(lists, [book(1).key]);
  const after = removeItemsFromAllLists(lists, [book(1).key]);
  assert.deepEqual(after, [list('a', 'A', [book(2).key]), list('b', 'B', [])]);
  assert.deepEqual(restoreMemberships(after, memberships), lists);
  // A list made since the removal is left alone, and a deleted one stays deleted.
  const changed = [after[1], list('c', 'C', [])];
  assert.deepEqual(restoreMemberships(changed, memberships), [list('b', 'B', [book(1).key]), list('c', 'C', [])]);
});

const fileFor = (items: readonly SharedBook[], name = 'Book club') =>
  JSON.stringify(buildListFile({ app: 'loft', listType: READLIST_LIST_TYPE, name, items }));
const parse = (text: string) =>
  parseSharedListImport(text, { app: 'loft', appName: 'Loft', listType: READLIST_LIST_TYPE, parseItem: parseSharedBook });

test('a list file carries the books only, with no Finished marks, ratings, or notes', () => {
  const shared = toSharedBook(book(1, { finished: true, rating: 5, notes: 'Mine', readAt: '2026-02-01T00:00:00.000Z' }));
  assert.deepEqual(Object.keys(shared).sort(), ['authors', 'coverId', 'editionKey', 'formats', 'isbn', 'key', 'series', 'subjects', 'title', 'year']);
  assert.doesNotMatch(fileFor([shared]), /finished|rating|notes|addedAt|readAt/i);
});

test('personal or unknown fields in a file are dropped, and unusable entries are skipped', () => {
  const result = parse(
    fileFor([
      { ...toSharedBook(book(1)), finished: true, rating: 5, notes: 'x' } as unknown as SharedBook,
      { key: 'https://example.com', title: 'Bad key' } as unknown as SharedBook,
    ])
  );
  assert.ok(result.ok);
  if (result.ok) assert.deepEqual(result.list.items, [toSharedBook(book(1))]);
});

test('a full backup is not a list file', () => {
  assert.equal(parse(JSON.stringify(buildBackup('loft', 2, { library: [book(1)], follows: [], view: {} }, new Date()))).ok, false);
});

test('import merges into a same-named list without duplicating or touching anything else', () => {
  const mine = book(1, { finished: true, rating: 4, notes: 'Keep' });
  const lists = [list('a', 'book club', [book(1).key]), list('b', 'Other', [book(1).key])];
  const items = [mine, book(2), book(3), book(3)].map(toSharedBook);
  const merged = mergeImportedReadlist([mine, book(2)], lists, { name: 'Book Club', items }, new Date('2026-12-23T00:00:00Z'));
  assert.deepEqual(merged.added.map((b) => b.key), [book(3).key]);
  assert.deepEqual(merged.library.map((b) => b.key), [book(3).key, book(1).key, book(2).key]);
  assert.equal(merged.library[1], mine);
  assert.equal(merged.added[0].finished, false);
  assert.deepEqual(merged.lists, [list('a', 'book club', [book(1).key, book(2).key, book(3).key]), lists[1]]);
});

test('import makes a new list in file order, and a manual entry keeps its local key', () => {
  const manual = toSharedBook(book(1, { key: 'local:abc123xyz' }));
  const merged = mergeImportedReadlist([book(2)], [], { name: 'New', items: [manual, toSharedBook(book(3))] });
  assert.deepEqual(merged.added.map((b) => b.key), ['local:abc123xyz', book(3).key]);
  assert.ok(merged.added[0].addedAt > merged.added[1].addedAt);
  assert.deepEqual(merged.lists.map((l) => [l.name, l.itemIds]), [['New', ['local:abc123xyz', book(3).key]]]);
});

test('import never takes the Readlist past what a backup accepts', () => {
  const full = Array.from({ length: LIMITS.library }, (_, i) => book(1, { key: `/works/OL${i + 1}W` }));
  const extra = toSharedBook(book(1, { key: `/works/OL${LIMITS.library + 1}W` }));
  const merged = mergeImportedReadlist(full, [], { name: 'Big', items: [toSharedBook(full[0]), extra] });
  assert.equal(merged.library.length, LIMITS.library);
  assert.deepEqual(merged.lists[0].itemIds, [full[0].key]);
});

test('adding to lists does not duplicate', () => {
  const made = createList([], 'A', { id: 'a', itemIds: [book(1).key] });
  assert.deepEqual(addItemsToLists(made!.lists, ['a'], [book(1).key, book(2).key])[0].itemIds, [book(1).key, book(2).key]);
});

test('removing from several lists leaves the Readlist only for books left on no list, and Undo restores both', () => {
  const library = [book(1), book(2), book(3)];
  const lists = [list('a', 'A', [book(1).key, book(2).key]), list('b', 'B', [book(2).key, book(3).key]), list('c', 'C', [book(3).key])];
  const plan = planListsRemoval(library, lists, ['a', 'b'], [book(1).key, book(2).key, book(3).key]);
  assert.deepEqual(plan.lists, [list('a', 'A', []), list('b', 'B', []), list('c', 'C', [book(3).key])]);
  assert.deepEqual(plan.removed.books.map((b) => b.item.key), [book(1).key, book(2).key]);
  assert.deepEqual(restoreMemberships(plan.lists, plan.memberships), lists);
  // A book on none of the chosen lists stays on the Readlist.
  const untouched = planListsRemoval(library, lists, ['a'], [book(3).key]);
  assert.deepEqual(untouched.removed.books, []);
  assert.deepEqual(listsHolding(lists, [book(3).key]).map((l) => l.id), ['b', 'c']);
});
