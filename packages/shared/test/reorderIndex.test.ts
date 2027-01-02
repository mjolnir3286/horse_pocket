import assert from 'node:assert/strict';
import test from 'node:test';
import { reorderIndexFromY } from '../src/ui/reorderIndex.ts';

const rows = [
  { top: 0, bottom: 40 },
  { top: 40, bottom: 80 },
  { top: 80, bottom: 120 },
];

test('reorder index follows clientY against the row midpoints', () => {
  assert.equal(reorderIndexFromY(-10, rows), 0);
  assert.equal(reorderIndexFromY(10, rows), 0);
  assert.equal(reorderIndexFromY(20, rows), 1);
  assert.equal(reorderIndexFromY(50, rows), 1);
  assert.equal(reorderIndexFromY(100, rows), 2);
  assert.equal(reorderIndexFromY(200, rows), 2);
  assert.equal(reorderIndexFromY(10, []), 0);
});
