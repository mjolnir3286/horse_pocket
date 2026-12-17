import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareNotes, deleteTag, firstLine, matchesDate, noteTitle, sanitizeData, type Note } from './data.ts';

const note = (over: Partial<Note>): Note => ({ id: 'n', title: '', text: '', tags: [], createdAt: '2026-12-10T12:00:00.000Z', updatedAt: '2026-12-10T12:00:00.000Z', ...over });

test('the first line is the title unless the user set one', () => {
  assert.equal(firstLine('\n  Groceries  \nmilk'), 'Groceries');
  assert.equal(noteTitle({ title: '', text: 'Call Sam\nabout Friday' }), 'Call Sam');
  assert.equal(noteTitle({ title: 'Plans', text: 'Call Sam' }), 'Plans');
  assert.equal(noteTitle({ title: ' ', text: '' }), 'Untitled');
});

test('sanitizeData keeps known fields only and drops unknown tags from notes', () => {
  const data = sanitizeData({
    tags: [{ id: 't1', name: ' Work ', color: '#8b5cf6', extra: 1 }, { id: 't2', name: '', color: null }, { id: 't3', name: 'X', color: 'red' }],
    notes: [{ id: 'a', text: 'hi', tags: ['t1', 'nope', 't1'], createdAt: '2026-12-01T00:00:00Z', evil: true }, { text: 'no id' }],
  });
  assert.deepEqual(data?.tags, [{ id: 't1', name: 'Work', color: '#8b5cf6' }, { id: 't3', name: 'X', color: null }]);
  assert.equal(data?.notes.length, 1);
  assert.deepEqual(data?.notes[0].tags, ['t1']);
  assert.equal(data?.notes[0].createdAt, '2026-12-01T00:00:00.000Z');
  assert.equal(sanitizeData([]), null);
});

test('deleting a tag takes it off notes', () => {
  const next = deleteTag({ tags: [{ id: 't1', name: 'A', color: null }], notes: [note({ tags: ['t1'] })] }, 't1');
  assert.deepEqual(next.tags, []);
  assert.deepEqual(next.notes[0].tags, []);
});

test('date filters and the default newest-first sort', () => {
  const now = new Date(2026, 11, 17, 9);
  const today = new Date(2026, 11, 17, 8).toISOString();
  const old = new Date(2026, 10, 1, 8).toISOString();
  assert.ok(matchesDate(today, 'today', { from: '', to: '' }, now));
  assert.ok(!matchesDate(old, 'month', { from: '', to: '' }, now));
  assert.ok(matchesDate(old, 'range', { from: '2026-11-01', to: '2026-11-01' }, now));
  assert.ok(matchesDate(old, 'range', { from: '2026-11-30', to: '2026-10-30' }, now), 'a reversed range still works');
  assert.ok(!matchesDate(today, 'range', { from: '', to: '2026-12-16' }, now));
  const sorted = [note({ id: 'a', createdAt: old }), note({ id: 'b', createdAt: today })].sort(compareNotes('newest'));
  assert.deepEqual(sorted.map((n) => n.id), ['b', 'a']);
});
