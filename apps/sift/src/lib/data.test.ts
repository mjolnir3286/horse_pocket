import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY_DATA, bookProgress, highlightId, lastReadAfterMark, lastReadAfterOpen, nextUnreadAfter, sanitizeData, sanitizeNote, sanitizeRef, setBookRead, toggleKey } from './data.ts';
import { BOOKS, TOTAL_CHAPTERS } from './books.ts';
import { SIFT_ACHIEVEMENTS, achievementsFor } from './achievements.ts';

test('sanitizeData refuses non-objects and fills missing fields', () => {
  assert.equal(sanitizeData(null), null);
  assert.equal(sanitizeData([]), null);
  assert.deepEqual(sanitizeData({}), EMPTY_DATA);
});

test('sanitizeData keeps known fields and drops bad records', () => {
  const data = sanitizeData({
    translation: 'kjv',
    read: ['JHN.3', 'JHN.3', 'JHN.99', 'XYZ.1', 5],
    lastRead: { bookId: 'PSA', chapter: 23, extra: 1 },
    bookmarks: [{ id: 'b1', bookId: 'GEN', chapter: 1, verse: 1, createdAt: '2026-01-01T00:00:00.000Z' }, { id: 'b2', bookId: 'GEN', chapter: 51 }],
    highlights: [{ id: 'x', bookId: 'JHN', chapter: 3, verse: 16, color: 'green' }, { bookId: 'JHN', chapter: 3, verse: 17, color: 'purple' }],
    notes: [{ id: 'n1', text: 'hi', ref: null, createdAt: 'a', updatedAt: 'b', extra: true }, 'nope'],
    extra: 'ignored',
  });
  assert.ok(data);
  assert.equal(data.translation, 'kjv');
  assert.deepEqual(data.read, ['JHN.3']);
  assert.deepEqual(data.lastRead, { bookId: 'PSA', chapter: 23 });
  assert.equal(data.bookmarks.length, 1);
  assert.equal(data.highlights.length, 1);
  assert.equal(data.highlights[0].id, highlightId('JHN', 3, 16));
  assert.equal(data.notes.length, 1);
  assert.equal('extra' in data.notes[0], false);
  assert.equal(sanitizeData({ translation: 'niv' })?.translation, 'web');
});

test('sanitizeRef checks the book, chapter and verse range', () => {
  assert.deepEqual(sanitizeRef({ bookId: 'JHN', chapter: 3, verse: 16, verseEnd: 18 }), { bookId: 'JHN', chapter: 3, verse: 16, verseEnd: 18 });
  assert.deepEqual(sanitizeRef({ bookId: 'JHN', chapter: 3, verse: 16, verseEnd: 2 }), { bookId: 'JHN', chapter: 3, verse: 16 });
  assert.equal(sanitizeRef({ bookId: 'JHN', chapter: 22 }), null);
  assert.equal(sanitizeRef({ bookId: 'ZZZ', chapter: 1 }), null);
});

test('sanitizeNote caps long text', () => {
  const note = sanitizeNote({ id: 'n', text: 'x'.repeat(20000), ref: null, createdAt: 'a', updatedAt: 'a' });
  assert.ok(note && note.text.length <= 10000);
});

test('book progress and marking a whole book', () => {
  const read = setBookRead(['GEN.1'], 'RUT', true);
  assert.deepEqual(bookProgress(new Set(read), 'RUT'), { done: 4, total: 4 });
  assert.deepEqual(bookProgress(new Set(read), 'GEN'), { done: 1, total: 50 });
  assert.deepEqual(setBookRead(read, 'RUT', false), ['GEN.1']);
  assert.deepEqual(toggleKey(['a'], 'b', true), ['a', 'b']);
  assert.deepEqual(toggleKey(['a', 'b'], 'a', false), ['b']);
});

test('achievements: every id earned exists, hints are short, and none start with "You"', () => {
  const ids = new Set(SIFT_ACHIEVEMENTS.map((a) => a.id));
  assert.equal(ids.size, SIFT_ACHIEVEMENTS.length);
  const events = [
    { type: 'chapter-read', bookDone: true },
    { type: 'bookmark' },
    { type: 'highlight' },
    { type: 'note' },
    { type: 'search', query: 'love' },
    { type: 'timeline-event' },
    { type: 'lineage-figure' },
    { type: 'daily-open' },
  ] as const;
  const earned = new Set(events.flatMap((e) => achievementsFor(e)));
  for (const id of earned) assert.ok(ids.has(id), id);
  assert.equal(earned.size, ids.size);
  assert.deepEqual(achievementsFor({ type: 'search', query: '  ' }), []);
  assert.ok(!achievementsFor({ type: 'chapter-read', bookDone: false }).includes('first-book'));
  for (const a of SIFT_ACHIEVEMENTS) {
    const text = JSON.stringify(a);
    assert.doesNotMatch(text, /"You /);
  }
});

// ---------- Continue reading ----------

const at = (bookId: string, chapter: number) => ({ bookId, chapter });
const keys = (...ks: string[]) => new Set(ks);

test('nextUnreadAfter moves to the next chapter and skips chapters already read', () => {
  assert.deepEqual(nextUnreadAfter(keys('EXO.14'), at('EXO', 14)), at('EXO', 15));
  assert.deepEqual(nextUnreadAfter(keys('EXO.14', 'EXO.15', 'EXO.16'), at('EXO', 14)), at('EXO', 17));
});

test('nextUnreadAfter crosses book boundaries', () => {
  const ruth = BOOKS.find((b) => b.id === 'RUT')!;
  assert.deepEqual(nextUnreadAfter(keys(`RUT.${ruth.chapters}`), at('RUT', ruth.chapters)), at('1SA', 1));
  // The end of Malachi leads into Matthew.
  assert.deepEqual(nextUnreadAfter(keys('MAL.4'), at('MAL', 4)), at('MAT', 1));
  // Jude's last chapter leads into Revelation.
  const jude = BOOKS.find((b) => b.id === 'JUD')!;
  assert.deepEqual(nextUnreadAfter(keys(`JUD.${jude.chapters}`), at('JUD', jude.chapters)), at('REV', 1));
});

test('nextUnreadAfter wraps to the first earlier unread chapter at Revelation 22', () => {
  assert.deepEqual(nextUnreadAfter(keys('REV.22'), at('REV', 22)), at('GEN', 1));
  assert.deepEqual(nextUnreadAfter(keys('REV.22', 'GEN.1', 'GEN.2'), at('REV', 22)), at('GEN', 3));
  // Later chapters read, earlier ones partly read: still wraps to the earliest unread.
  assert.deepEqual(nextUnreadAfter(keys('GEN.2', 'REV.21', 'REV.22'), at('REV', 21)), at('GEN', 1));
});

test('nextUnreadAfter returns null when every chapter is read, or the chapter is not real', () => {
  const all = new Set(BOOKS.flatMap((b) => Array.from({ length: b.chapters }, (_, i) => `${b.id}.${i + 1}`)));
  assert.equal(all.size, TOTAL_CHAPTERS);
  assert.equal(TOTAL_CHAPTERS, 1189);
  assert.equal(nextUnreadAfter(all, at('REV', 22)), null);
  assert.equal(nextUnreadAfter(all, at('GEN', 1)), null);
  assert.equal(nextUnreadAfter(keys(), at('GEN', 51)), null);
  assert.equal(nextUnreadAfter(keys(), at('XXX', 1)), null);
});

test('opening a chapter directly in Read moves Continue reading; jumps leave it alone', () => {
  const spot = at('EXO', 14);
  const php4 = at('PHP', 4);
  assert.deepEqual(lastReadAfterOpen(spot, php4, 'read'), php4);
  assert.deepEqual(lastReadAfterOpen(null, php4, 'read'), php4);
  assert.equal(lastReadAfterOpen(spot, php4, 'jump'), spot);
  assert.equal(lastReadAfterOpen(null, php4, 'jump'), null);
  // Opening the same chapter again keeps the stored spot as it is.
  assert.equal(lastReadAfterOpen(spot, at('EXO', 14), 'read'), spot);
});

test('marking the Continue reading chapter read moves it on; other marks leave it', () => {
  const spot = at('EXO', 14);
  assert.deepEqual(lastReadAfterMark(spot, ['EXO.14'], true, spot), at('EXO', 15));
  // Marking a different chapter or book read doesn't move it, even if the spot was already read.
  assert.equal(lastReadAfterMark(spot, ['EXO.14', 'PHP.4'], true, at('PHP', 4)), spot);
  assert.equal(lastReadAfterMark(spot, ['EXO.14', 'GEN.1'], true, { bookId: 'GEN' }), spot);
  // Marking the spot's whole book read moves it past the book.
  const exo = BOOKS.find((b) => b.id === 'EXO')!;
  const exoRead = Array.from({ length: exo.chapters }, (_, i) => `EXO.${i + 1}`);
  assert.deepEqual(lastReadAfterMark(spot, exoRead, true, { bookId: 'EXO' }), at('LEV', 1));
  // Marking unread never moves it, and neither does having no spot yet.
  assert.equal(lastReadAfterMark(spot, [], false, spot), spot);
  assert.equal(lastReadAfterMark(null, ['EXO.14'], true, spot), null);
});

test('marking the last unread chapter read leaves Continue reading where it is', () => {
  const all = BOOKS.flatMap((b) => Array.from({ length: b.chapters }, (_, i) => `${b.id}.${i + 1}`));
  assert.deepEqual(lastReadAfterMark(at('REV', 22), all, true, at('REV', 22)), at('REV', 22));
});
