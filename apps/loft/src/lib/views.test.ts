import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Book, FollowedAuthor, LibraryItem } from './books.ts';
import {
  DEFAULT_VIEW,
  applyDiscoverView,
  applyReadlistView,
  applyUpcomingView,
  buildAuthorRows,
  firstSeen,
  latestByAuthor,
  parseSort,
  READLIST_SORTS,
  readlistAuthors,
  sanitizeView,
  sortAuthorRows,
  titleSortKey,
} from './views.ts';

const book = (key: number, title: string, extra: Partial<Book> = {}): Book => ({
  key: `/works/OL${key}W`,
  title,
  authors: [],
  year: null,
  coverId: null,
  editionKey: null,
  isbn: null,
  formats: [],
  subjects: [],
  series: null,
  ...extra,
});

const item = (b: Book, extra: Partial<LibraryItem> = {}): LibraryItem => ({
  ...b,
  shelf: 'toRead',
  rating: null,
  notes: '',
  addedAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
  shelfChangedAt: '2026-11-01T00:00:00.000Z',
  readAt: null,
  ...extra,
});

const herbert = { key: 'OL1A', name: 'Frank Herbert' };
const atwood = { key: 'OL2A', name: 'Margaret Atwood' };

const lib: LibraryItem[] = [
  item(book(1, 'The Dune', { authors: [herbert], formats: ['print'] }), { addedAt: '2026-11-03T00:00:00.000Z', shelf: 'read', rating: 5, readAt: '2026-11-20T00:00:00.000Z' }),
  item(book(2, 'Alias Grace', { authors: [atwood], formats: ['ebook'] }), { addedAt: '2026-11-05T00:00:00.000Z', rating: 3 }),
  item(book(3, 'Cat’s Eye', { authors: [atwood] }), { addedAt: '2026-11-04T00:00:00.000Z', shelf: 'read', readAt: '2026-11-25T00:00:00.000Z' }),
  item(book(4, 'Zine', {}), { addedAt: 'bad' }),
];

const keys = (list: readonly { key: string }[]) => list.map((b) => Number(b.key.replace(/\D/g, '')));

test('sanitizeView falls back to defaults for unknown values', () => {
  assert.deepEqual(sanitizeView(null), DEFAULT_VIEW);
  assert.deepEqual(sanitizeView({ readlist: { sort: 'nope', shelf: 'reading', minRating: 2 } }).readlist, DEFAULT_VIEW.readlist);
  const v = sanitizeView({ readlist: { sort: 'rating', hideRead: true }, discover: { period: 'monthly', sort: 'title' }, authors: { sort: 'lastRelease' } });
  assert.equal(v.readlist.sort, 'rating');
  assert.equal(v.readlist.hideRead, true);
  assert.equal(v.discover.sort, 'title');
  assert.equal('period' in v.discover, false);
  assert.deepEqual(sanitizeView({ discover: { period: 'daily' } }).discover, DEFAULT_VIEW.discover);
  assert.deepEqual(sanitizeView({ discover: { period: 'monthly' } }).discover, DEFAULT_VIEW.discover);
  assert.equal(v.authors.sort, 'lastRelease');
  assert.equal(parseSort(READLIST_SORTS, 'evil', 'added'), 'added');
});

test('Readlist sorts: date added (default), title, author, rating, recently read', () => {
  const view = DEFAULT_VIEW.readlist;
  assert.deepEqual(keys(applyReadlistView(lib, view)), [2, 3, 1, 4], 'newest added first, bad dates last');
  assert.deepEqual(keys(applyReadlistView(lib, { ...view, sort: 'title' })), [2, 3, 1, 4], '"The Dune" sorts under D');
  assert.deepEqual(keys(applyReadlistView(lib, { ...view, sort: 'author' })), [2, 3, 1, 4], 'Atwood, Atwood, Herbert, no author last');
  assert.deepEqual(keys(applyReadlistView(lib, { ...view, sort: 'rating' })), [1, 2, 3, 4], 'unrated last, by title');
  assert.deepEqual(keys(applyReadlistView(lib, { ...view, sort: 'recentlyRead' })), [3, 1, 2, 4], 'To Read books last');
});

test('Readlist filters: shelf, Hide read, rating, author, format', () => {
  const view = DEFAULT_VIEW.readlist;
  assert.deepEqual(keys(applyReadlistView(lib, { ...view, shelf: 'read' })), [3, 1]);
  assert.deepEqual(keys(applyReadlistView(lib, { ...view, hideRead: true })), [2, 4]);
  assert.deepEqual(keys(applyReadlistView(lib, { ...view, minRating: 4 })), [1]);
  assert.deepEqual(keys(applyReadlistView(lib, { ...view, author: 'Margaret Atwood' })), [2, 3]);
  assert.deepEqual(keys(applyReadlistView(lib, { ...view, format: 'ebook' })), [2]);
  assert.deepEqual(readlistAuthors(lib), ['Frank Herbert', 'Margaret Atwood']);
});

test('Discover keeps relevance order by default and sorts years with unknowns last', () => {
  const results = [book(5, 'B', { year: 2001 }), book(6, 'A'), book(7, 'C', { year: 1990, formats: ['audio'] })];
  const v = DEFAULT_VIEW.discover;
  assert.deepEqual(keys(applyDiscoverView(results, v, new Set())), [5, 6, 7]);
  assert.deepEqual(keys(applyDiscoverView(results, { ...v, sort: 'yearNewest' }, new Set())), [5, 7, 6]);
  assert.deepEqual(keys(applyDiscoverView(results, { ...v, sort: 'yearOldest' }, new Set())), [7, 5, 6]);
  assert.deepEqual(keys(applyDiscoverView(results, { ...v, hideOnList: true }, new Set(['/works/OL5W']))), [6, 7]);
  assert.deepEqual(keys(applyDiscoverView(results, { ...v, format: 'audio' }, new Set())), [7]);
});

test('Upcoming Soonest puts this year and later first, then older years, unknown last', () => {
  const list = [book(1, 'Old', { year: 2025 }), book(2, 'Next', { year: 2027 }), book(3, 'Now', { year: 2026 }), book(4, 'None')];
  const v = DEFAULT_VIEW.upcoming;
  assert.deepEqual(keys(applyUpcomingView(list, v, new Set(), new Set(), 2026)), [3, 2, 1, 4]);
  assert.deepEqual(keys(applyUpcomingView(list, { ...v, sort: 'latest' }, new Set(), new Set(), 2026)), [2, 3, 1, 4]);
});

test('Upcoming filters: followed authors only, series only, hide on Readlist', () => {
  const list = [book(1, 'A', { authors: [herbert], series: 'Dune', year: 2026 }), book(2, 'B', { authors: [atwood], year: 2026 })];
  const v = DEFAULT_VIEW.upcoming;
  assert.deepEqual(keys(applyUpcomingView(list, { ...v, followedOnly: true }, new Set(['OL2A']), new Set(), 2026)), [2]);
  assert.deepEqual(keys(applyUpcomingView(list, { ...v, seriesOnly: true }, new Set(), new Set(), 2026)), [1]);
  assert.deepEqual(keys(applyUpcomingView(list, { ...v, hideOnList: true }, new Set(), new Set(['/works/OL1W']), 2026)), [2]);
});

test('Authors: first check records the latest without a badge; a newer release is badged and on top', () => {
  const follows: FollowedAuthor[] = [
    { key: 'OL1A', name: 'Frank Herbert', followedAt: '2026-11-01T00:00:00.000Z', seenLatestKey: null },
    { key: 'OL2A', name: 'Margaret Atwood', followedAt: '2026-11-01T00:00:00.000Z', seenLatestKey: '/works/OL8W' },
  ];
  const latest = latestByAuthor([book(9, 'New Atwood', { authors: [atwood], year: 2026 }), book(10, 'Herbert', { authors: [herbert], year: 2024 }), book(8, 'Old Atwood', { authors: [atwood], year: 2019 })]);
  assert.equal(latest.get('OL2A')?.key, '/works/OL9W');
  const seen = firstSeen(follows, latest);
  assert.equal(seen?.[0].seenLatestKey, '/works/OL10W');
  assert.equal(seen?.[1].seenLatestKey, '/works/OL8W', 'already-seen authors are left alone');
  const rows = buildAuthorRows(seen!, latest, lib, 2026);
  assert.deepEqual(rows.map((r) => r.isNew), [false, true]);
  assert.equal(rows[0].onListCount, 1);
  assert.deepEqual(sortAuthorRows(rows, 'nameAz').map((r) => r.follow.key), ['OL2A', 'OL1A'], 'new release on top');
  const plain = buildAuthorRows(follows.map((f) => ({ ...f, seenLatestKey: latest.get(f.key)!.key })), latest, lib, 2026);
  assert.deepEqual(sortAuthorRows(plain, 'nameZa').map((r) => r.follow.key), ['OL2A', 'OL1A']);
  assert.deepEqual(sortAuthorRows(plain, 'lastRelease').map((r) => r.follow.key), ['OL2A', 'OL1A']);
  assert.deepEqual(sortAuthorRows(plain, 'nameAz').map((r) => r.follow.key), ['OL1A', 'OL2A']);
});

test('titleSortKey ignores a leading article', () => {
  assert.equal(titleSortKey('The Hobbit'), 'Hobbit');
  assert.equal(titleSortKey('An Echo'), 'Echo');
  assert.equal(titleSortKey('Theory'), 'Theory');
});
