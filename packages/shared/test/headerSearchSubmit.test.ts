import assert from 'node:assert/strict';
import { test } from 'node:test';
import { headerSearchSubmit } from '../src/ui/headerSearchSubmit.ts';

test('online submit searches with the trimmed text', () => {
  assert.deepEqual(headerSearchSubmit('online', '  dune ', false), { action: 'search', query: 'dune' });
});

test('online submit does nothing when empty or busy', () => {
  assert.deepEqual(headerSearchSubmit('online', '   ', false), { action: 'none' });
  assert.deepEqual(headerSearchSubmit('online', 'dune', true), { action: 'none' });
});

test('local submit only closes the keyboard', () => {
  assert.deepEqual(headerSearchSubmit('local', 'milk', false), { action: 'dismiss-keyboard' });
  assert.deepEqual(headerSearchSubmit('local', '', false), { action: 'dismiss-keyboard' });
});
