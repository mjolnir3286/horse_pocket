import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIST_BOOK_CAP, LIST_MAX_AGE_MS, LOFT_LISTS_ATTRIBUTION, freshBooks, parsePrebuiltFile, popularFromFile, resolveList, upcomingFromFile, type LoftListsFile } from './prebuilt.ts';

const NOW = Date.parse('2026-12-02T12:00:00.000Z');
const FRESH = '2026-12-02T11:00:00.000Z';
const STALE = new Date(NOW - LIST_MAX_AGE_MS - 60_000).toISOString();

const dune = {
  key: '/works/OL893414W',
  title: 'Dune',
  authors: [{ key: 'OL79034A', name: 'Frank Herbert' }],
  year: 1965,
  coverId: 11481354,
  editionKey: 'OL32848840M',
  isbn: '9780441172719',
  formats: ['print'],
  subjects: ['Science Fiction'],
  series: 'Dune',
  coverUrl: 'https://covers.openlibrary.org/b/id/11481354-M.jpg',
};

function file(over: Partial<LoftListsFile> = {}): LoftListsFile {
  return {
    generatedAt: FRESH,
    attribution: { ...LOFT_LISTS_ATTRIBUTION },
    upcoming: { fetchedAt: FRESH, books: [dune] },
    popular: { fetchedAt: FRESH, books: [dune] },
    ...over,
  };
}

test('a fresh file yields books and does not ask Open Library', async () => {
  const parsed = parsePrebuiltFile(file());
  assert.ok(parsed);
  assert.equal(upcomingFromFile(parsed, false, NOW), 'file');
  assert.equal(popularFromFile(parsed, NOW), 'file');
  let liveCalls = 0;
  const books = await resolveList(freshBooks(parsed.upcoming, NOW), async () => {
    liveCalls += 1;
    return [];
  });
  assert.equal(liveCalls, 0);
  assert.equal(books[0]?.key, '/works/OL893414W');
  assert.equal(books[0]?.coverId, 11481354);
  assert.equal('coverUrl' in (books[0] ?? {}), false);
});

test('a missing, unreadable, or stale file falls back to a live read', async () => {
  assert.equal(parsePrebuiltFile(null), null);
  assert.equal(parsePrebuiltFile('nope'), null);
  assert.equal(parsePrebuiltFile({}), null);
  assert.equal(upcomingFromFile(null, false, NOW), 'live');
  assert.equal(popularFromFile(null, NOW), 'live');

  const stale = parsePrebuiltFile(file({ upcoming: { fetchedAt: STALE, books: [dune] } }));
  assert.equal(freshBooks(stale?.upcoming, NOW), null);
  assert.equal(upcomingFromFile(stale, false, NOW), 'live');
  assert.equal(popularFromFile(stale, NOW), 'file', 'a fresh popular list is still used');

  const future = parsePrebuiltFile(file({ popular: { fetchedAt: new Date(NOW + 10 * 60_000).toISOString(), books: [dune] } }));
  assert.equal(popularFromFile(future, NOW), 'live');

  let liveCalls = 0;
  const books = await resolveList(null, async () => {
    liveCalls += 1;
    return [{ ...dune, authors: [...dune.authors], formats: [...dune.formats], subjects: [...dune.subjects] }];
  });
  assert.equal(liveCalls, 1);
  assert.equal(books.length, 1);
});

test('followed-author upcoming stays live even when the shared file is fresh', () => {
  const parsed = parsePrebuiltFile(file());
  assert.equal(upcomingFromFile(parsed, true, NOW), 'followed');
});

test('an empty fresh list is used and does not fall back', async () => {
  const parsed = parsePrebuiltFile(file({ upcoming: { fetchedAt: FRESH, books: [] } }));
  assert.deepEqual(freshBooks(parsed?.upcoming, NOW), []);
  let liveCalls = 0;
  const books = await resolveList(freshBooks(parsed?.upcoming, NOW), async () => {
    liveCalls += 1;
    return [];
  });
  assert.equal(liveCalls, 0);
  assert.deepEqual(books, []);
});

test('the reader rebuilds known fields, caps the list, and ignores unsafe keys', () => {
  const books = Array.from({ length: LIST_BOOK_CAP + 10 }, (_, i) => ({
    key: `/works/OL${i + 1}W`,
    title: `Book ${i}`,
    coverUrl: 'https://covers.openlibrary.org/b/id/1-M.jpg',
  }));
  const parsed = parsePrebuiltFile(
    JSON.parse(
      JSON.stringify({
        generatedAt: FRESH,
        upcoming: { fetchedAt: FRESH, books, prototype: { polluted: true } },
        popular: {
          fetchedAt: FRESH,
          books: [
            { key: '/works/OL893414W', title: 'Dune', constructor: { prototype: { polluted: true } } },
            { key: 'not-a-work', title: 'Drop me' },
            'x',
          ],
        },
      }).replace('"generatedAt"', '"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"generatedAt"')
    )
  );
  assert.equal(parsed?.upcoming?.books.length, LIST_BOOK_CAP);
  assert.equal(parsed?.popular?.books.length, 1);
  assert.equal(parsed?.attribution, undefined, 'a file without attribution still reads');
  assert.equal(({} as { polluted?: boolean }).polluted, undefined);
  const raw = JSON.stringify(parsed);
  assert.equal(raw.includes('covers.openlibrary.org'), false);
  assert.equal(raw.includes('coverUrl'), false);
});

test('an older file that stored daily and monthly keeps only the weekly list', () => {
  const parsed = parsePrebuiltFile({
    generatedAt: FRESH,
    upcoming: null,
    popular: {
      daily: { fetchedAt: FRESH, books: [{ key: '/works/OL2W', title: 'Daily only' }] },
      weekly: { fetchedAt: FRESH, books: [dune] },
      monthly: { fetchedAt: FRESH, books: [{ key: '/works/OL3W', title: 'Monthly only' }] },
    },
  });
  assert.equal(parsed?.popular?.books.length, 1);
  assert.equal(parsed?.popular?.books[0]?.title, 'Dune');
  assert.equal(popularFromFile(parsed, NOW), 'file');
  const raw = JSON.stringify(parsed);
  assert.equal(raw.includes('Daily only'), false);
  assert.equal(raw.includes('Monthly only'), false);
});

test('file attribution matches the daily list credit when it is present', () => {
  const parsed = parsePrebuiltFile(file());
  assert.deepEqual(parsed?.attribution, LOFT_LISTS_ATTRIBUTION);
  assert.match(LOFT_LISTS_ATTRIBUTION.openLibrary, /Open Library/);
  assert.equal(LOFT_LISTS_ATTRIBUTION.license, 'https://openlibrary.org/developers/licensing');
});
