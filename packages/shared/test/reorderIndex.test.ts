import assert from 'node:assert/strict';
import test from 'node:test';
import { draggedRowCenter, reorderIndexFromCenter, reorderSlots } from '../src/ui/reorderIndex.ts';

const rows = [
  { top: 0, bottom: 40 },
  { top: 40, bottom: 80 },
  { top: 80, bottom: 120 },
];

test('a 1px move does not change the reorder index', () => {
  const center = draggedRowCenter(21, 0);
  assert.equal(reorderIndexFromCenter(center, 0, rows), 0);
});

test('an off-center grab and a small move do not change the reorder index', () => {
  const grabOffset = 5;
  const center = draggedRowCenter(26, grabOffset);
  assert.equal(center, 21);
  assert.equal(reorderIndexFromCenter(center, 0, rows), 0);
});

test('moving the center past the next row midpoint advances one index', () => {
  assert.equal(reorderIndexFromCenter(61, 0, rows), 1);
});

test('dragging to the first row center lands at index 0', () => {
  assert.equal(reorderIndexFromCenter(20, 2, rows), 0);
});

test('dragging to the last row center lands at the last index', () => {
  assert.equal(reorderIndexFromCenter(100, 0, rows), 2);
});

test('live reorder slots follow the current order and the start heights', () => {
  const slots = reorderSlots(rows, [1, 0, 2]);
  assert.deepEqual(slots, [
    { top: 0, bottom: 40 },
    { top: 40, bottom: 80 },
    { top: 80, bottom: 120 },
  ]);
});
