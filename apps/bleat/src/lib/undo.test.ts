import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deleteTag, type AppData, type Note } from './data.ts';
import { captureDeletedNote, captureDeletedTag, restoreDeletedNote, restoreDeletedTag } from './undo.ts';

const note = (id: string, tags: string[] = []): Note => ({ id, title: '', text: id, tags, createdAt: '2026-12-10T12:00:00.000Z', updatedAt: '2026-12-10T12:00:00.000Z' });

test('Undo puts a deleted note back where it was', () => {
  const data: AppData = { tags: [], notes: [note('a'), note('b'), note('c')] };
  const deleted = captureDeletedNote(data, 'b')!;
  const after = { ...data, notes: data.notes.filter((n) => n.id !== 'b') };
  assert.deepEqual(restoreDeletedNote(after, deleted), data);
  assert.equal(restoreDeletedNote(data, deleted), data);
  assert.equal(captureDeletedNote(data, 'nope'), null);
});

test('Undo leaves off tags that were deleted after the note', () => {
  const data: AppData = { tags: [{ id: 't1', name: 'A', color: null }], notes: [note('a', ['t1'])] };
  const deleted = captureDeletedNote(data, 'a')!;
  const after: AppData = { tags: [], notes: [] };
  assert.deepEqual(restoreDeletedNote(after, deleted).notes[0].tags, []);
});

test('Undo restores a deleted tag and its links on notes', () => {
  const data: AppData = {
    tags: [{ id: 't0', name: 'Z', color: null }, { id: 't1', name: 'A', color: '#8b5cf6' }, { id: 't2', name: 'B', color: null }],
    notes: [note('a', ['t0', 't1', 't2']), note('b', []), note('c', ['t1'])],
  };
  const deleted = captureDeletedTag(data, 't1')!;
  const after = deleteTag(data, 't1');
  assert.deepEqual(restoreDeletedTag(after, deleted), data);
});

test('Undo of a tag skips notes deleted since then', () => {
  const data: AppData = { tags: [{ id: 't1', name: 'A', color: null }], notes: [note('a', ['t1']), note('b', ['t1'])] };
  const deleted = captureDeletedTag(data, 't1')!;
  const after: AppData = { tags: [], notes: [note('b', [])] };
  const restored = restoreDeletedTag(after, deleted);
  assert.deepEqual(restored.tags, data.tags);
  assert.deepEqual(restored.notes, [note('b', ['t1'])]);
  assert.equal(captureDeletedTag(data, 'nope'), null);
});
