import { test } from 'node:test';
import assert from 'node:assert/strict';
import { earnsFullyLoaded } from './fullyLoaded.ts';

test('a user edit that fills the wheel to 12 unlocks Fully Loaded', () => {
  assert.equal(earnsFullyLoaded('editor', 12), true);
});

test('a user edit that leaves fewer than 12 entries does not', () => {
  assert.equal(earnsFullyLoaded('editor', 11), false);
  assert.equal(earnsFullyLoaded('editor', 0), false);
});

test('a backup import never unlocks it, even with a full wheel', () => {
  assert.equal(earnsFullyLoaded('import', 12), false);
});

test('the data loaded at start never unlocks it', () => {
  assert.equal(earnsFullyLoaded('startup', 12), false);
});
