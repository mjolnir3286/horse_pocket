import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requestRoll } from './rollSource.ts';

test('an accepted shake request starts a roll credited to the shake', () => {
  assert.deepEqual(requestRoll('shake', false), { source: 'shake', pending: 'tap' });
});

test('an accepted tap starts a roll credited to the tap', () => {
  assert.deepEqual(requestRoll('tap', false), { source: 'tap', pending: 'tap' });
});

test('a shake request refused because a roll is animating starts nothing and leaves no shake label', () => {
  assert.deepEqual(requestRoll('shake', true), { source: null, pending: 'tap' });
});

test('a refused tap also leaves no label', () => {
  assert.deepEqual(requestRoll('tap', true), { source: null, pending: 'tap' });
});
