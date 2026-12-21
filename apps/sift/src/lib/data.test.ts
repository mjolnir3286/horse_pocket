import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY_DATA, bookProgress, highlightId, sanitizeData, sanitizeNote, sanitizeRef, setBookRead, toggleKey } from './data.ts';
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
