import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLOATING_DEFAULT, parseFloatingPosition, positionFromPoint, snapToSide } from '../src/ui/floatingPosition.ts';

test('parseFloatingPosition accepts two numbers and clamps them', () => {
  assert.deepEqual(parseFloatingPosition({ x: 0.2, y: 0.7 }), { x: 0.2, y: 0.7 });
  assert.deepEqual(parseFloatingPosition({ x: -3, y: 9 }), { x: 0, y: 1 });
});

test('parseFloatingPosition rejects anything else', () => {
  for (const bad of [null, undefined, 'x', 4, [], { x: 1 }, { x: '1', y: 0 }, { x: NaN, y: 0 }, { x: 0, y: Infinity }]) {
    assert.equal(parseFloatingPosition(bad), null);
  }
});

test('positionFromPoint centers the button on the pointer and clamps to the area', () => {
  const area = { left: 10, top: 100, width: 356, height: 456 };
  assert.deepEqual(positionFromPoint(area, 56, 10 + 28, 100 + 28), { x: 0, y: 0 });
  assert.deepEqual(positionFromPoint(area, 56, 10 + 28 + 150, 100 + 28 + 200), { x: 0.5, y: 0.5 });
  assert.deepEqual(positionFromPoint(area, 56, 9999, -50), { x: 1, y: 0 });
});

test('positionFromPoint falls back to the default corner when the area is too small', () => {
  assert.deepEqual(positionFromPoint({ left: 0, top: 0, width: 40, height: 40 }, 56, 5, 5), FLOATING_DEFAULT);
});

test('snapToSide picks the nearer side and keeps the height', () => {
  assert.deepEqual(snapToSide({ x: 0.49, y: 0.3 }), { x: 0, y: 0.3 });
  assert.deepEqual(snapToSide({ x: 0.5, y: 0.8 }), { x: 1, y: 0.8 });
});
