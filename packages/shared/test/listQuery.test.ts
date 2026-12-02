import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyListQuery,
  compareFoldedText,
  compareNumbers,
  DISCOVER_SEARCH_PLACEHOLDER,
  foldSearchText,
  itemMatchesQuery,
  LIST_SEARCH_PLACEHOLDER,
  noMatchesMessage,
  pickOption,
  searchPlaceholder,
  searchQueryForTab,
} from '../src/ui/listQuery.ts';

interface Item {
  title: string;
  author?: string;
  name?: string;
  kind: 'show' | 'movie' | 'book' | 'author';
  year: number | null;
}

const library: Item[] = [
  { title: 'Café Society', author: 'Woody Allen', kind: 'movie', year: 2016 },
  { title: 'The Office', author: 'Ricky Gervais', kind: 'show', year: 2001 },
  { title: 'Naïve', author: 'Émile Zola', kind: 'book', year: null },
  { title: 'Dune', author: 'Frank Herbert', kind: 'book', year: 1965 },
  { title: 'élan', author: 'Someone', kind: 'book', year: 2010 },
];

const textOf = (item: Item) => [item.title, item.author, item.name];
const booksOnly = (item: Item) => item.kind === 'book';
const byTitle = (a: Item, b: Item) => compareFoldedText(a.title, b.title);

test('search folds case and accents', () => {
  assert.equal(foldSearchText('  CAFÉ  '), 'cafe');
  assert.equal(foldSearchText('Naïve'), 'naive');
  assert.equal(foldSearchText('Émile Zola'), 'emile zola');
  assert.equal(foldSearchText('Ångström'), 'angstrom');
  assert.equal(foldSearchText('España'), 'espana');
  assert.equal(foldSearchText('İstanbul'), 'istanbul');
  assert.equal(foldSearchText('The   Office'), 'the office');

  assert.equal(itemMatchesQuery('cafe', ['Café Society']), true);
  assert.equal(itemMatchesQuery('CAFÉ', ['cafe society']), true);
  assert.equal(itemMatchesQuery('naive', ['Naïve']), true);
  assert.equal(itemMatchesQuery('EMILE', ['Émile Zola']), true);
  assert.equal(itemMatchesQuery('the  office', ['The Office']), true);
  assert.equal(itemMatchesQuery('jose', ['José Saramago']), true);
  assert.equal(itemMatchesQuery('zzz', ['The Office']), false);
  assert.equal(itemMatchesQuery('   ', ['The Office']), true);
  assert.equal(itemMatchesQuery('nherb', ['Ann', 'Herbert']), false);
});

test('list search matches title, author, or name, and ignores fields the app did not pass', () => {
  assert.equal(itemMatchesQuery('herbert', ['Dune', 'Frank Herbert']), true);
  assert.equal(itemMatchesQuery('herbert', ['Dune']), false);
  assert.equal(itemMatchesQuery('JOSE', ['José Saramago']), true);
  assert.equal(itemMatchesQuery('saramago', ['Dune']), false);
});

test('applyListQuery filters, then searches, then sorts, without mutating the list', () => {
  const snapshot = library.map((item) => ({ ...item }));

  const byAuthor = applyListQuery(library, {
    query: 'zola',
    textOf,
    filters: [booksOnly],
    compare: byTitle,
  });
  assert.deepEqual(
    byAuthor.map((item) => item.title),
    ['Naïve'],
  );

  const moviesNamedCafe = applyListQuery(library, {
    query: 'CAFÉ',
    textOf: (item) => [item.title],
    filters: [(item) => item.kind === 'movie' || item.kind === 'show'],
  });
  assert.deepEqual(
    moviesNamedCafe.map((item) => item.title),
    ['Café Society'],
  );

  const booksByTitle = applyListQuery(library, {
    query: ' ',
    textOf,
    filters: [booksOnly],
    compare: byTitle,
  });
  assert.deepEqual(
    booksByTitle.map((item) => item.title),
    ['Dune', 'élan', 'Naïve'],
  );

  assert.deepEqual(library, snapshot);
});

test('an empty query keeps filtered items, and a missing text reader does not search', () => {
  const shows = applyListQuery(library, {
    query: '',
    filters: [(item) => item.kind === 'show'],
  });
  assert.deepEqual(
    shows.map((item) => item.title),
    ['The Office'],
  );

  const untouched = applyListQuery(library, { query: 'dune' });
  assert.equal(untouched.length, library.length);
  assert.notEqual(untouched, library);
});

test('sort is accent-insensitive, and missing numbers stay last', () => {
  const titles = ['Éclair', 'apple', 'Banana', 'café', 'Cafe'];
  assert.deepEqual(
    [...titles].sort(compareFoldedText).map((title) => foldSearchText(title)),
    ['apple', 'banana', 'cafe', 'cafe', 'eclair'],
  );

  const byYear = (direction: 'asc' | 'desc') =>
    applyListQuery(library, {
      compare: (a, b) => compareNumbers(a.year, b.year, direction) || compareFoldedText(a.title, b.title),
    }).map((item) => item.title);

  assert.deepEqual(byYear('desc'), ['Café Society', 'élan', 'The Office', 'Dune', 'Naïve']);
  assert.deepEqual(byYear('asc'), ['Dune', 'The Office', 'élan', 'Café Society', 'Naïve']);

  assert.equal(compareNumbers(null, null), 0);
  assert.ok(compareNumbers(null, 1, 'desc') > 0);
  assert.ok(compareNumbers(Number.NaN, 1) > 0);
  assert.equal(compareNumbers(4, 4, 'desc'), 0);
});

test('pickOption accepts only a chip or sort value the app supplied', () => {
  const typeChips = [
    { value: 'all', label: 'All' },
    { value: 'tv', label: 'Shows' },
    { value: 'movie', label: 'Movies' },
  ] as const;
  assert.equal(pickOption(typeChips, 'movie', 'all'), 'movie');
  assert.equal(pickOption(typeChips, 'shows', 'all'), 'all');
  assert.equal(pickOption(typeChips, 'TV', 'all'), 'all');

  const ratings = [
    { value: 0, label: 'Any rating' },
    { value: 4, label: '4+' },
  ] as const;
  assert.equal(pickOption(ratings, 4, 0), 4);
  assert.equal(pickOption(ratings, '4', 0), 0);
  assert.equal(pickOption(ratings, 9, 0), 0);

  const sorts = [
    { value: 'recent', label: 'Recently added', shortLabel: 'Recent' },
    { value: 'title', label: 'Title A–Z', shortLabel: 'Title' },
  ] as const;
  assert.equal(pickOption(sorts, 'title', 'recent'), 'title');
  assert.equal(pickOption(sorts, 'upcoming', 'recent'), 'recent');
});

test('search copy, tab changes, and the empty state', () => {
  assert.equal(searchPlaceholder('local'), LIST_SEARCH_PLACEHOLDER);
  assert.equal(searchPlaceholder('online'), DISCOVER_SEARCH_PLACEHOLDER);
  assert.equal(LIST_SEARCH_PLACEHOLDER, 'Search this list');
  assert.equal(DISCOVER_SEARCH_PLACEHOLDER, 'Discover something new');
  assert.equal(noMatchesMessage('Watchlist'), 'No matches in your Watchlist');
  assert.equal(noMatchesMessage('  Readlist '), 'No matches in your Readlist');
  assert.equal(noMatchesMessage(' '), 'No matches');

  assert.equal(searchQueryForTab('watchlist', 'discover', 'dune'), '');
  assert.equal(searchQueryForTab('authors', 'authors', 'Émile'), 'Émile');
});
