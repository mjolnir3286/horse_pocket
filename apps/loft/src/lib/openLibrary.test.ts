import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  authorSearchUrl,
  authorsWorksUrl,
  coverUrl,
  deriveFormats,
  parseAuthorSearch,
  parseDoc,
  parseSearchResponse,
  parseTrendingResponse,
  parseWork,
  recentBooksUrl,
  searchUrl,
  subjectSearchUrl,
  authorNames,
  titleAndAuthor,
  trendingUrl,
  workUrl,
} from './openLibrary.ts';

const fixture = (name: string): unknown => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));

test('every request URL goes through the relay over https (#259)', () => {
  const urls = [
    searchUrl('all', 'dune'),
    searchUrl('title', 'dune'),
    searchUrl('author', 'herbert'),
    authorSearchUrl('herbert'),
    trendingUrl(),
    subjectSearchUrl('Science Fiction'),
    recentBooksUrl(2026),
    authorsWorksUrl(['OL79034A'], 2026),
    workUrl('/works/OL893414W'),
  ];
  for (const u of urls) {
    assert.ok(u);
    const parsed = new URL(u);
    assert.equal(parsed.origin, 'https://relay.horsepocket.com', u);
    assert.ok(parsed.pathname.startsWith('/openlibrary/'), u);
  }
  assert.equal(new URL(trendingUrl()).pathname, '/openlibrary/trending/weekly.json');
});

test('search modes map to q, title, and author; an ISBN goes through q', () => {
  assert.equal(new URL(searchUrl('all', 'dune')!).searchParams.get('q'), 'dune');
  assert.equal(new URL(searchUrl('title', 'dune')!).searchParams.get('title'), 'dune');
  assert.equal(new URL(searchUrl('author', 'herbert')!).searchParams.get('author'), 'herbert');
  const isbn = new URL(searchUrl('title', '978-0-441-17271-9')!);
  assert.equal(isbn.searchParams.get('q'), '9780441172719');
  assert.equal(isbn.searchParams.get('title'), null);
  assert.equal(searchUrl('all', '   '), null);
  assert.ok(new URL(searchUrl('all', 'x')!).searchParams.get('fields'), 'asks only for the fields Loft uses');
});

test('author and work URLs refuse anything that is not an Open Library id', () => {
  assert.equal(workUrl('/works/../../x'), null);
  assert.equal(authorsWorksUrl(['OL1A) OR (title:x', 'nope'], 2026), null);
  const q = new URL(authorsWorksUrl(['OL1A', 'OL2A'], 2026)!).searchParams.get('q');
  assert.equal(q, 'author_key:(OL1A OR OL2A) AND first_publish_year:[* TO 2027]');
  assert.equal(new URL(recentBooksUrl(2026)).searchParams.get('q'), 'first_publish_year:[2025 TO 2027]');
});

test('coverUrl builds only covers.openlibrary.org links from a numeric id', () => {
  assert.equal(coverUrl(11481354, 'M'), 'https://covers.openlibrary.org/b/id/11481354-M.jpg');
  assert.equal(coverUrl(null), null);
  assert.equal(coverUrl(-1), null);
  assert.equal(coverUrl(1.5), null);
});

test('parseSearchResponse reads the search fixture', () => {
  const books = parseSearchResponse(fixture('search-dune.json'));
  assert.ok(books.length >= 2);
  const dune = books[0];
  assert.equal(dune.key, '/works/OL893414W');
  assert.equal(dune.title, 'Dune');
  assert.deepEqual(dune.authors, [{ key: 'OL79034A', name: 'Frank Herbert' }]);
  assert.equal(dune.year, 1965);
  assert.equal(dune.coverId, 11481354);
  assert.equal(dune.editionKey, 'OL32848840M');
  assert.equal(dune.isbn?.length, 13);
  assert.deepEqual(dune.formats, ['print', 'ebook', 'audio']);
  assert.equal(dune.series, 'Dune');
  assert.ok(dune.subjects.length > 0 && dune.subjects.length <= 8);
});

test('parseDoc drops junk docs and bad years', () => {
  assert.equal(parseDoc({ key: '/books/OL1M', title: 'Edition, not work' }), null);
  assert.equal(parseDoc({ key: '/works/OL1W' }), null);
  assert.equal(parseDoc('x'), null);
  const junk = parseDoc({ key: '/works/OL1W', title: 'History', first_publish_year: 9981, author_name: ['A', 'B'], author_key: ['OL1A'] });
  assert.equal(junk?.year, null);
  assert.deepEqual(
    junk?.authors.map((a) => a.key),
    [null, null],
    'author keys are dropped when the lists do not line up'
  );
  assert.deepEqual(parseSearchResponse({ docs: 'nope' }), []);
  assert.deepEqual(parseSearchResponse(null), []);
});

test('parseTrendingResponse reads the trending fixture (no format data there)', () => {
  const books = parseTrendingResponse(fixture('trending-weekly.json'));
  assert.equal(books.length, 3);
  for (const b of books) {
    assert.match(b.key, /^\/works\/OL\d+W$/);
    assert.ok(b.authors[0]?.key);
  }
});

test('parseAuthorSearch reads the author fixture', () => {
  const hits = parseAuthorSearch(fixture('authors-herbert.json'));
  assert.ok(hits.length > 0);
  for (const h of hits) assert.match(h.key, /^OL\d+A$/);
  assert.deepEqual(parseAuthorSearch({ docs: [{ key: 'javascript:x', name: 'X' }] }), []);
});

test('parseWork reads string or { value } descriptions and strips links', () => {
  const work = parseWork(fixture('work-dune.json'));
  assert.ok(work.description?.startsWith('Set on the desert planet Arrakis'));
  assert.equal(work.description?.includes('\r'), false);
  assert.equal(parseWork({ description: { type: '/type/text', value: 'See [Dune](https://x.example)' } }).description, 'See Dune');
  assert.equal(parseWork({}).description, null);
});

test('deriveFormats only claims formats the data lists', () => {
  assert.deepEqual(deriveFormats(['Hardcover', 'MP3 CD'], 'no_ebook'), ['print', 'audio']);
  assert.deepEqual(deriveFormats([], 'borrowable'), ['ebook']);
  assert.deepEqual(deriveFormats(undefined, undefined), []);
  assert.deepEqual(deriveFormats(['Unknown binding'], 'no_ebook'), []);
});

test('titleAndAuthor joins up to three authors', () => {
  assert.equal(titleAndAuthor({ title: 'Dune', authors: [{ key: null, name: 'Frank Herbert' }] }), 'Dune by Frank Herbert');
  assert.equal(titleAndAuthor({ title: 'Anon', authors: [] }), 'Anon');
});

test('authorNames copies every author, not a shortened list', () => {
  assert.equal(authorNames([]), '');
  assert.equal(authorNames([{ name: '  ' }, { name: 'Ada' }]), 'Ada');
  assert.equal(
    authorNames([{ name: 'One' }, { name: 'Two' }, { name: 'Three' }, { name: 'Four' }]),
    'One, Two, Three, Four'
  );
});
