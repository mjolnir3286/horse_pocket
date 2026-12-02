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
  DATA_VERSION,
  followAuthor,
  hasPersonalData,
  importSummary,
  libraryNeedsMigration,
  manualBook,
  newLocalKey,
  readLoftData,
  setFinished,
  setOnReadlist,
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

test('cleanLibraryItem fixes markers, rating, notes, and timestamps', () => {
  const now = new Date('2026-12-01T12:00:00Z');
  const item = cleanLibraryItem({ ...dune, finished: 'yes', rating: 9, notes: 5, addedAt: 'yesterday', readAt: '2026-01-01T00:00:00Z' }, now);
  assert.ok(item);
  assert.equal(item.finished, false, 'only a real boolean (or a version 1 Read shelf) marks a book finished');
  assert.equal(item.rating, null);
  assert.equal(item.notes, '');
  assert.equal(item.addedAt, now.toISOString());
  assert.equal(item.readAt, null, 'readAt only exists on finished books');
  assert.equal('shelf' in item, false);
  const done = cleanLibraryItem({ ...dune, finished: true, rating: 4, notes: 'Line 1\nLine 2', addedAt: '2026-11-01T00:00:00Z' }, now);
  assert.equal(done?.finished, true);
  assert.equal(done?.rating, 4);
  assert.equal(done?.notes, 'Line 1\nLine 2');
  assert.equal(done?.readAt, '2026-11-01T00:00:00.000Z', 'a finished book with no date falls back to when it was added');
});

test('version 1 shelves migrate in place: toRead is Readlist only, read is Readlist plus Finished keeping readAt', () => {
  const now = new Date('2026-12-02T12:00:00Z');
  const v1 = [
    { ...dune, shelf: 'read', rating: 5, notes: 'Loved it', addedAt: '2026-10-01T00:00:00Z', updatedAt: '2026-11-02T00:00:00Z', shelfChangedAt: '2026-11-02T00:00:00Z', readAt: '2026-11-01T09:30:00Z' },
    { ...dune, key: '/works/OL2W', title: 'Children of Dune', shelf: 'toRead', addedAt: '2026-11-05T00:00:00Z', shelfChangedAt: '2026-11-05T00:00:00Z', readAt: null },
    { ...dune, key: '/works/OL3W', title: 'Heretics', shelf: 'read', addedAt: '2026-09-01T00:00:00Z', shelfChangedAt: '2026-09-15T00:00:00Z' },
    { ...dune, key: '/works/OL4W', title: 'Odd', shelf: 'reading', addedAt: '2026-09-01T00:00:00Z' },
  ];
  assert.equal(libraryNeedsMigration(v1), true);
  const lib = cleanLibrary(v1);
  assert.equal(lib.length, 4, 'nobody loses a book');
  assert.deepEqual(
    lib.map((b) => [b.title, b.finished, b.readAt]),
    [
      ['Dune', true, '2026-11-01T09:30:00.000Z'],
      ['Children of Dune', false, null],
      ['Heretics', true, '2026-09-15T00:00:00.000Z'],
      ['Odd', false, null],
    ]
  );
  assert.equal(lib[0].rating, 5);
  assert.equal(lib[0].notes, 'Loved it');
  assert.equal(lib[0].addedAt, '2026-10-01T00:00:00.000Z');
  for (const item of lib) {
    assert.equal('shelf' in item, false);
    assert.equal('shelfChangedAt' in item, false);
  }
  assert.equal(libraryNeedsMigration(lib), false, 'migrated data is written back once, then left alone');
  assert.deepEqual(cleanLibrary(JSON.parse(JSON.stringify(lib)), ), lib, 'migrated data round-trips through storage');
  assert.equal(libraryNeedsMigration(null), false);
  assert.equal(libraryNeedsMigration([]), false);
  assert.ok(DATA_VERSION >= 2);
});

test('cleanLibrary and cleanFollows drop duplicates and junk', () => {
  const lib = cleanLibrary([{ ...dune, finished: true }, { ...dune, finished: false }, { key: 'bad' }, 7]);
  assert.equal(lib.length, 1);
  assert.equal(lib[0].finished, true);
  assert.deepEqual(cleanLibrary('nope'), []);
  const follows = cleanFollows([
    { key: 'OL79034A', name: 'Frank Herbert', followedAt: '2026-12-01T00:00:00Z', seenLatestKey: '/works/OL1W' },
    { key: 'OL79034A', name: 'Dup' },
    { key: '/authors/OL79034A', name: 'Prefixed' },
    { key: 'OL2A', name: '' },
  ]);
  assert.deepEqual(follows, [{ key: 'OL79034A', name: 'Frank Herbert', followedAt: '2026-12-01T00:00:00.000Z', seenLatestKey: '/works/OL1W' }]);
});

test('Readlist and Finished markers are independent, and Finished also adds to the Readlist', () => {
  const t1 = new Date('2026-12-01T10:00:00Z');
  const t2 = new Date('2026-12-02T10:00:00Z');
  let lib = setOnReadlist([], dune, true, t1);
  assert.equal(lib.length, 1);
  assert.equal(lib[0].finished, false);
  assert.equal(lib[0].readAt, null);
  assert.equal(setOnReadlist(lib, dune, true, t2)[0].addedAt, t1.toISOString(), 'adding twice changes nothing');
  lib = updateItem(lib, dune.key, { rating: 5, notes: 'Great' }, t1);
  lib = setFinished(lib, dune, true, t2);
  assert.equal(lib.length, 1);
  assert.equal(lib[0].finished, true);
  assert.equal(lib[0].rating, 5);
  assert.equal(lib[0].notes, 'Great');
  assert.equal(lib[0].addedAt, t1.toISOString());
  assert.equal(lib[0].readAt, t2.toISOString());
  lib = setFinished(lib, dune, false, t2);
  assert.equal(lib.length, 1, 'unmarking Finished keeps the book on the Readlist');
  assert.equal(lib[0].finished, false);
  assert.equal(lib[0].readAt, null);
  assert.equal(lib[0].notes, 'Great');
  assert.equal(updateItem(lib, dune.key, { rating: 7 })[0].rating, null, 'out-of-range ratings are cleared');

  const other = { ...dune, key: '/works/OL2W', title: 'Children of Dune' };
  const added = setFinished(lib, other, true, t2);
  assert.equal(added.length, 2, 'marking a new book Finished puts it on the Readlist');
  assert.deepEqual([added[0].key, added[0].finished, added[0].readAt], [other.key, true, t2.toISOString()]);
  assert.equal(setFinished(lib, other, false, t2).length, 1, 'unmarking a book that is not saved adds nothing');

  assert.equal(setOnReadlist(added, dune, false).length, 1, 'turning Readlist off removes the book');
  assert.equal(setOnReadlist(added, other, false)[0].key, dune.key);
});

test('hasPersonalData asks before a rating or notes would be lost', () => {
  assert.equal(hasPersonalData(undefined), false);
  assert.equal(hasPersonalData({ rating: null, notes: '  ' }), false);
  assert.equal(hasPersonalData({ rating: 3, notes: '' }), true);
  assert.equal(hasPersonalData({ rating: null, notes: 'x' }), true);
});

test('importSummary counts finished books', () => {
  const lib = cleanLibrary([{ ...dune, shelf: 'read' }, { ...dune, key: '/works/OL2W', shelf: 'toRead' }]);
  assert.match(importSummary({ library: lib, follows: [], view: null }, ''), /2 books \(1 finished\)/);
})

test('manual entries get a local key and need a title', () => {
  const key = newLocalKey(() => 0.5);
  assert.match(key, /^local:[a-z0-9]{16}$/);
  const b = manualBook({ title: '  My Zine ', author: 'Me', year: '2020' }, key);
  assert.equal(b?.title, 'My Zine');
  assert.deepEqual(b?.authors, [{ key: null, name: 'Me' }]);
  assert.equal(b?.year, 2020);
  assert.equal(b?.isbn, null);
  assert.ok(cleanBook(b), 'a manual entry survives the sanitizer');
  assert.equal(manualBook({ title: ' ', author: '', year: '' }), null);
  assert.equal(manualBook({ title: 'Dune', author: '', year: '', isbn: '978-0-441-17271-9' }, key)?.isbn, '9780441172719', 'a valid ISBN is saved');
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
