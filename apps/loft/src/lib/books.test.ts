import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  APP_PREFIX,
  CACHE_KEY,
  FOLLOWS_KEY,
  LIBRARY_KEY,
  LIMITS,
  VIEW_KEY,
  cleanBook,
  cleanFollows,
  cleanLibrary,
  cleanLibraryItem,
  followAuthor,
  manualBook,
  newLocalKey,
  placeOnShelf,
  readLoftData,
  updateItem,
  type Book,
} from './books.ts';

const dune: Book = {
  key: '/works/OL893414W',
  title: 'Dune',
  authors: [{ key: 'OL79034A', name: 'Frank Herbert' }],
  year: 1965,
  coverId: 11481354,
  editionKey: 'OL32848840M',
  isbn: '9780450051722',
  formats: ['print', 'ebook'],
  subjects: ['Science Fiction'],
  series: 'Dune',
};

test('every storage key uses the loft_ prefix, so Reset app data clears it', () => {
  for (const key of [LIBRARY_KEY, FOLLOWS_KEY, VIEW_KEY, CACHE_KEY]) {
    assert.ok(key.startsWith(APP_PREFIX), key);
    assert.match(key, /_v\d+$/);
  }
});

test('cleanBook keeps known fields only and fixes bad values', () => {
  const raw = { ...dune, extra: 'x', coverUrl: 'javascript:alert(1)', year: 9981, isbn: '978-0-450-05172-2', formats: ['print', 'vinyl'] };
  const b = cleanBook(raw);
  assert.ok(b);
  assert.equal('extra' in b, false);
  assert.equal('coverUrl' in b, false);
  assert.equal(b.year, null, 'years past 2100 are bad catalog data');
  assert.equal(b.isbn, '9780450051722');
  assert.deepEqual(b.formats, ['print']);
});

test('cleanBook refuses bad keys, missing titles, and non-objects', () => {
  assert.equal(cleanBook({ ...dune, key: '/authors/OL1A' }), null);
  assert.equal(cleanBook({ ...dune, key: 'https://evil.example/works/OL1W' }), null);
  assert.equal(cleanBook({ ...dune, title: '   ' }), null);
  assert.equal(cleanBook(null), null);
  assert.equal(cleanBook([dune]), null);
});

test('cleanBook drops bad author keys but keeps the name, and caps lengths', () => {
  const b = cleanBook({ ...dune, title: 'x'.repeat(1000), authors: [{ key: '../x', name: 'A\u0000B' }, { name: '' }, 'nope'] });
  assert.ok(b);
  assert.equal(b.title.length, LIMITS.title);
  assert.deepEqual(b.authors, [{ key: null, name: 'A B' }]);
});

test('cleanLibraryItem fixes shelf, rating, notes, and timestamps', () => {
  const now = new Date('2026-12-01T12:00:00Z');
  const item = cleanLibraryItem({ ...dune, shelf: 'reading', rating: 9, notes: 5, addedAt: 'yesterday', readAt: '2026-01-01T00:00:00Z' }, now);
  assert.ok(item);
  assert.equal(item.shelf, 'toRead', 'unknown shelves become To Read; there is no Reading shelf');
  assert.equal(item.rating, null);
  assert.equal(item.notes, '');
  assert.equal(item.addedAt, now.toISOString());
  assert.equal(item.readAt, null, 'readAt only exists on the Read shelf');
  const read = cleanLibraryItem({ ...dune, shelf: 'read', rating: 4, notes: 'Line 1\nLine 2', addedAt: '2026-11-01T00:00:00Z' }, now);
  assert.equal(read?.rating, 4);
  assert.equal(read?.notes, 'Line 1\nLine 2');
  assert.equal(read?.readAt, '2026-11-01T00:00:00.000Z');
});

test('cleanLibrary and cleanFollows drop duplicates and junk', () => {
  const lib = cleanLibrary([{ ...dune, shelf: 'read' }, { ...dune, shelf: 'toRead' }, { key: 'bad' }, 7]);
  assert.equal(lib.length, 1);
  assert.equal(lib[0].shelf, 'read');
  assert.deepEqual(cleanLibrary('nope'), []);
  const follows = cleanFollows([
    { key: 'OL79034A', name: 'Frank Herbert', followedAt: '2026-12-01T00:00:00Z', seenLatestKey: '/works/OL1W' },
    { key: 'OL79034A', name: 'Dup' },
    { key: '/authors/OL79034A', name: 'Prefixed' },
    { key: 'OL2A', name: '' },
  ]);
  assert.deepEqual(follows, [{ key: 'OL79034A', name: 'Frank Herbert', followedAt: '2026-12-01T00:00:00.000Z', seenLatestKey: '/works/OL1W' }]);
});

test('placeOnShelf adds, moves, and keeps rating and notes', () => {
  const t1 = new Date('2026-12-01T10:00:00Z');
  const t2 = new Date('2026-12-02T10:00:00Z');
  let lib = placeOnShelf([], dune, 'toRead', t1);
  assert.equal(lib[0].readAt, null);
  lib = updateItem(lib, dune.key, { rating: 5, notes: 'Great' }, t1);
  lib = placeOnShelf(lib, dune, 'read', t2);
  assert.equal(lib.length, 1);
  assert.equal(lib[0].shelf, 'read');
  assert.equal(lib[0].rating, 5);
  assert.equal(lib[0].notes, 'Great');
  assert.equal(lib[0].addedAt, t1.toISOString());
  assert.equal(lib[0].readAt, t2.toISOString());
  assert.equal(updateItem(lib, dune.key, { rating: 7 })[0].rating, null, 'out-of-range ratings are cleared');
});

test('manual entries get a local key and need a title', () => {
  const key = newLocalKey(() => 0.5);
  assert.match(key, /^local:[a-z0-9]{16}$/);
  const b = manualBook({ title: '  My Zine ', author: 'Me', year: '2020' }, key);
  assert.equal(b?.title, 'My Zine');
  assert.deepEqual(b?.authors, [{ key: null, name: 'Me' }]);
  assert.equal(b?.year, 2020);
  assert.ok(cleanBook(b), 'a manual entry survives the sanitizer');
  assert.equal(manualBook({ title: ' ', author: '', year: '' }), null);
});

test('followAuthor does not add twice', () => {
  const once = followAuthor([], { key: 'OL79034A', name: 'Frank Herbert' });
  assert.equal(followAuthor(once, { key: 'OL79034A', name: 'Frank Herbert' }).length, 1);
  assert.equal(followAuthor([], { key: 'bad', name: 'X' }).length, 0);
});

test('readLoftData accepts the shared section and the older per-app shape', () => {
  const section = readLoftData({ library: [dune], follows: [], view: { readlist: { sort: 'title' } } });
  assert.equal(section?.library.length, 1);
  assert.deepEqual(section?.view, { readlist: { sort: 'title' } });
  const legacy = readLoftData({ library: [], follows: [{ key: 'OL79034A', name: 'Frank Herbert' }], settings: { authors: { sort: 'nameZa' } } });
  assert.equal(legacy?.follows.length, 1);
  assert.deepEqual(legacy?.view, { authors: { sort: 'nameZa' } });
  assert.equal(readLoftData({ note: 'not loft' }), null);
  assert.equal(readLoftData([]), null);
});
