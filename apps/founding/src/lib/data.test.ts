import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY_DATA, docProgress, lastReadAfterMark, lastReadAfterOpen, nextUnreadAfter, sanitizeData, setDocRead } from './data.ts';
import { achievementsFor, FOUNDING_ACHIEVEMENTS } from './achievements.ts';

test('saved and imported data is rebuilt from known fields only', () => {
  const data = sanitizeData({
    read: ['federalist/51', 'federalist/51', 'federalist/99', 'nope', 7],
    lastRead: { docId: 'federalist', sectionId: '2', extra: 1 },
    bookmarks: [{ id: 'b', docId: 'amendments', sectionId: 'amendment-4', para: 1, createdAt: '2026-01-01T00:00:00Z', evil: true }, { id: 'x', docId: '__proto__', sectionId: 'text' }],
    highlights: [{ docId: 'constitution', sectionId: 'preamble', para: 1, color: 'blue' }, { docId: 'constitution', sectionId: 'preamble', para: 1, color: 'red' }],
    notes: [{ id: 'n', ref: { docId: 'gettysburg', sectionId: 'text', para: 2 }, text: 'x', createdAt: 'bad' }, { id: 'empty', text: '  ' }],
    surprise: 1,
  })!;
  assert.deepEqual(Object.keys(data).sort(), ['bookmarks', 'highlights', 'lastRead', 'notes', 'read']);
  assert.deepEqual(data.read, ['federalist/51']);
  assert.deepEqual(data.lastRead, { docId: 'federalist', sectionId: '2' });
  assert.deepEqual(data.bookmarks, [{ id: 'b', docId: 'amendments', sectionId: 'amendment-4', para: 1, createdAt: '2026-01-01T00:00:00Z' }]);
  assert.equal(data.highlights.length, 1);
  assert.equal(data.highlights[0].id, 'constitution/preamble/1');
  assert.equal(data.notes.length, 1);
  assert.equal(sanitizeData('nope'), null);
  assert.deepEqual(sanitizeData({}), EMPTY_DATA);
});

test('reading progress and Continue reading', () => {
  const read = setDocRead([], 'declaration', true);
  assert.deepEqual(docProgress(new Set(read), 'declaration'), { done: 2, total: 2 });
  assert.deepEqual(setDocRead(read, 'declaration', false), []);
  assert.deepEqual(nextUnreadAfter(new Set(read), { docId: 'declaration', sectionId: 'text' }), { docId: 'constitution', sectionId: 'preamble' });
  const spot = { docId: 'declaration', sectionId: 'text' };
  assert.equal(lastReadAfterOpen(spot, { docId: 'federalist', sectionId: '1' }, 'jump'), spot);
  assert.deepEqual(lastReadAfterMark(spot, ['declaration/text'], true, spot), { docId: 'declaration', sectionId: 'signers' });
});

test('achievements come from actions, with short hints', () => {
  for (const a of FOUNDING_ACHIEVEMENTS) assert.doesNotMatch(a.hint, /^You\b/);
  assert.deepEqual(achievementsFor({ type: 'section-read', docDone: true }), ['first-section', 'first-doc']);
  assert.deepEqual(achievementsFor({ type: 'search', query: ' ' }), []);
});
