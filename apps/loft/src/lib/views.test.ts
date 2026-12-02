import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Book, FollowedAuthor, LibraryItem } from './books.ts';
// The shared list helper from the pinned snapshot (pure TypeScript), so these tests run what the app runs.
import { applyListQuery } from '../../../../packages/shared/published/0.4.0/src/ui/listQuery.ts';
import {
  DEFAULT_VIEW,
  authorRowText,
  buildAuthorRows,
  discoverQuery,
  firstSeen,
  latestByAuthor,
  readlistQuery,
  sanitizeView,
  sortAuthorRows,
  titleSortKey,
  upcomingQuery,
  type LoftView,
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
  finished: false,
  rating: null,
  notes: '',
  addedAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
  readAt: null,
  ...extra,
});

const herbert = { key: 'OL1A', name: 'Frank Herbert' };
const atwood = { key: 'OL2A', name: 'Margaret Atwood' };

const lib: LibraryItem[] = [
  item(book(1, 'The Dune', { authors: [herbert], formats: ['print'] }), { addedAt: '2026-11-03T00:00:00.000Z', finished: true, rating: 5, readAt: '2026-11-20T00:00:00.000Z' }),
  item(book(2, 'Alias Grace', { authors: [atwood], formats: ['ebook'] }), { addedAt: '2026-11-05T00:00:00.000Z', rating: 3 }),
  item(book(3, 'Cat’s Eye', { authors: [atwood] }), { addedAt: '2026-11-04T00:00:00.000Z', finished: true, readAt: '2026-11-25T00:00:00.000Z' }),
  item(book(4, 'Zine', {}), { addedAt: 'bad' }),
];

const keys = (list: readonly { key: string }[]) => list.map((b) => Number(b.key.replace(/\D/g, '')));

const readlist = (view: LoftView['readlist'], hideFinished = false, followed: ReadonlySet<string> = new Set(), query = '') =>
  applyListQuery(lib, readlistQuery(view, hideFinished, followed, query));

test('sanitizeView falls back to defaults for unknown values', () => {
  assert.deepEqual(sanitizeView(null), DEFAULT_VIEW);
  assert.equal(DEFAULT_VIEW.hideFinished, true, 'finished books are hidden by default');
  assert.deepEqual(sanitizeView({ readlist: { sort: 'nope', filter: 'reading' } }).readlist, DEFAULT_VIEW.readlist);
  const v = sanitizeView({ readlist: { sort: 'rating' }, discover: { period: 'monthly', sort: 'title' }, authors: { sort: 'lastRelease' }, hideFinished: 'no' });
  assert.equal(v.readlist.sort, 'rating');
  assert.equal(v.hideFinished, true);
  assert.equal(v.discover.sort, 'title');
  assert.equal('period' in v.discover, false);
  assert.deepEqual(sanitizeView({ discover: { period: 'daily', format: 'audio', hideOnList: true } }).discover, DEFAULT_VIEW.discover);
  assert.equal(v.authors.sort, 'lastRelease');
  assert.equal(sanitizeView({ hideFinished: false }).hideFinished, false);
});

test('sanitizeView maps saved Loft 0.2 views to the new controls', () => {
  const readShelf = sanitizeView({ readlist: { sort: 'recentlyRead', shelf: 'read', minRating: 0, author: 'X', format: 'print', hideRead: false } });
  assert.deepEqual(readShelf.readlist, { sort: 'recentlyFinished', filter: 'all' });
  assert.equal(readShelf.hideFinished, false, 'the Read shelf chip showed finished books, so they stay shown');
  assert.equal(sanitizeView({ readlist: { shelf: 'toRead' } }).hideFinished, true);
  assert.equal(sanitizeView({ readlist: { shelf: 'all', hideRead: true } }).hideFinished, true);
  assert.equal(sanitizeView({ readlist: { shelf: 'all', hideRead: false } }).hideFinished, true, 'hidden is the new default');
  assert.equal(sanitizeView({ readlist: { minRating: 4 } }).readlist.filter, 'rated');
  assert.deepEqual(sanitizeView({ upcoming: { sort: 'latest', followedOnly: true, seriesOnly: true, hideOnList: true } }).upcoming, {
    sort: 'latest',
    filter: 'followed',
    readlistOnly: false,
  });
  assert.equal(sanitizeView({ upcoming: { seriesOnly: true } }).upcoming.filter, 'series');
  assert.equal(sanitizeView({ readlist: { shelf: 'read' }, hideFinished: true }).hideFinished, true, 'a saved new value wins');
});

test('Readlist sorts: recently added (default), title, author, year, rating, recently finished', () => {
  const view = DEFAULT_VIEW.readlist;
  assert.deepEqual(keys(readlist(view)), [2, 3, 1, 4], 'newest added first, bad dates last');
  assert.deepEqual(keys(readlist({ ...view, sort: 'title' })), [2, 3, 1, 4], '"The Dune" sorts under D');
  assert.deepEqual(keys(readlist({ ...view, sort: 'author' })), [2, 3, 1, 4], 'Atwood, Atwood, Herbert, no author last');
  assert.deepEqual(keys(readlist({ ...view, sort: 'rating' })), [1, 2, 3, 4], 'unrated last, by title');
  assert.deepEqual(keys(readlist({ ...view, sort: 'recentlyFinished' })), [3, 1, 2, 4], 'unfinished books last');
});

test('Readlist sorts by publish year with unknown years last', () => {
  const withYears = [item(book(1, 'A', { year: 1965 })), item(book(2, 'B', { year: 2020 })), item(book(3, 'C'))];
  const run = (sort: 'yearNewest' | 'yearOldest') => keys(applyListQuery(withYears, readlistQuery({ sort, filter: 'all' }, false, new Set(), '')));
  assert.deepEqual(run('yearNewest'), [2, 1, 3]);
  assert.deepEqual(run('yearOldest'), [1, 2, 3]);
});

test('Readlist filters: Hide finished, chips, and the header search', () => {
  const view = DEFAULT_VIEW.readlist;
  assert.deepEqual(keys(readlist(view, true)), [2, 4], 'Hide finished hides finished books only');
  assert.deepEqual(keys(readlist({ ...view, filter: 'rated' })), [2, 1]);
  assert.deepEqual(keys(readlist({ ...view, filter: 'followed' }, false, new Set(['OL2A']))), [2, 3]);
  assert.deepEqual(keys(readlist({ ...view, filter: 'followed' }, true, new Set(['OL2A']))), [2]);
  assert.deepEqual(keys(readlist(view, false, new Set(), 'atwood')), [2, 3], 'search matches the author');
  assert.deepEqual(keys(readlist(view, false, new Set(), 'cats eye')), [], 'search is a substring match');
  assert.deepEqual(keys(readlist(view, false, new Set(), 'CAT’S')), [3], 'case-insensitive title match');
  assert.deepEqual(keys(readlist(view, true, new Set(), 'dune')), [], 'filters run before search');
});

test('Discover keeps Open Library order by default, sorts years with unknowns last, and hides finished books', () => {
  const results = [book(5, 'B', { year: 2001 }), book(6, 'A'), book(7, 'C', { year: 1990 })];
  const v = DEFAULT_VIEW.discover;
  const run = (view: LoftView['discover'], hide = false, finished: ReadonlySet<string> = new Set()) => keys(applyListQuery(results, discoverQuery(view, hide, finished)));
  assert.deepEqual(run(v), [5, 6, 7]);
  assert.deepEqual(run({ ...v, sort: 'yearNewest' }), [5, 7, 6]);
  assert.deepEqual(run({ ...v, sort: 'yearOldest' }), [7, 5, 6]);
  assert.deepEqual(run(v, true, new Set(['/works/OL5W'])), [6, 7]);
  assert.deepEqual(run(v, false, new Set(['/works/OL5W'])), [5, 6, 7], 'shown when the eye is open');
});

const upcoming = (list: Book[], v: LoftView['upcoming'], opts: { hide?: boolean; followed?: string[]; onList?: string[]; finished?: string[]; query?: string } = {}) =>
  keys(
    applyListQuery(
      list,
      upcomingQuery(v, opts.hide ?? false, { followed: new Set(opts.followed), onList: new Set(opts.onList), finished: new Set(opts.finished) }, opts.query ?? '', 2026)
    )
  );

test('Upcoming Soonest puts this year and later first, then older years, unknown last', () => {
  const list = [book(1, 'Old', { year: 2025 }), book(2, 'Next', { year: 2027 }), book(3, 'Now', { year: 2026 }), book(4, 'None')];
  const v = DEFAULT_VIEW.upcoming;
  assert.deepEqual(upcoming(list, v), [3, 2, 1, 4]);
  assert.deepEqual(upcoming(list, { ...v, sort: 'latest' }), [2, 3, 1, 4]);
});

test('Upcoming filters: followed authors, series, Readlist only, Hide finished, and search', () => {
  const list = [book(1, 'A', { authors: [herbert], series: 'Dune', year: 2026 }), book(2, 'B', { authors: [atwood], year: 2026 })];
  const v = DEFAULT_VIEW.upcoming;
  assert.deepEqual(upcoming(list, { ...v, filter: 'followed' }, { followed: ['OL2A'] }), [2]);
  assert.deepEqual(upcoming(list, { ...v, filter: 'series' }), [1]);
  assert.deepEqual(upcoming(list, { ...v, readlistOnly: true }, { onList: ['/works/OL1W'] }), [1]);
  assert.deepEqual(upcoming(list, v, { hide: true, finished: ['/works/OL1W'] }), [2]);
  assert.deepEqual(upcoming(list, v, { query: 'herbert' }), [1]);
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
  assert.deepEqual(applyListQuery(plain, { query: 'marg', textOf: authorRowText }).map((r) => r.follow.key), ['OL2A'], 'Authors search matches the name');
});

test('titleSortKey ignores a leading article', () => {
  assert.equal(titleSortKey('The Hobbit'), 'Hobbit');
  assert.equal(titleSortKey('An Echo'), 'Echo');
  assert.equal(titleSortKey('Theory'), 'Theory');
});
