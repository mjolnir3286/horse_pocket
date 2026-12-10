import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COOLDOWN_MS, createShakeDetector, isJolt, shakeTarget } from './shake.ts';

test('isJolt uses motion without gravity when the phone reports it', () => {
  assert.equal(isJolt({ x: 2, y: 1, z: 0.5 }, { x: 2, y: 10, z: 0.5 }), false);
  assert.equal(isJolt({ x: 14, y: 6, z: 2 }, null), true);
});

test('isJolt falls back to motion with gravity, allowing for gravity', () => {
  assert.equal(isJolt(null, { x: 0, y: 9.8, z: 0 }), false, 'a phone lying still');
  assert.equal(isJolt({ x: null, y: null, z: null }, { x: 15, y: 18, z: 8 }), true);
  assert.equal(isJolt(undefined, undefined), false);
});

test('a shake counts once per cooldown', () => {
  const detect = createShakeDetector();
  const hard = { x: 20, y: 0, z: 0 };
  assert.equal(detect(hard, null, 1000), true);
  assert.equal(detect(hard, null, 1000 + COOLDOWN_MS - 1), false);
  assert.equal(detect({ x: 1, y: 0, z: 0 }, null, 1000 + COOLDOWN_MS + 10), false);
  assert.equal(detect(hard, null, 1000 + COOLDOWN_MS + 20), true);
});

test('a shake rolls the open card, else the group, else nothing', () => {
  assert.equal(shakeTarget(true, 3), 'card');
  assert.equal(shakeTarget(true, 0), 'card');
  assert.equal(shakeTarget(false, 2), 'group');
  assert.equal(shakeTarget(false, 0), null);
});
