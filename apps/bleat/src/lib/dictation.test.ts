import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appendDictation } from './dictation.ts';

test('dictation into an empty note is the text alone', () => {
  assert.equal(appendDictation('', 'Hello there.', 100), 'Hello there.');
});

test('dictation keeps existing text and adds a space', () => {
  assert.equal(appendDictation('Buy milk', 'and eggs.', 100), 'Buy milk and eggs.');
});

test('dictation keeps a line break or space the user already typed at the end', () => {
  assert.equal(appendDictation('List:\n', 'Milk', 100), 'List:\nMilk');
  assert.equal(appendDictation('Buy ', 'milk', 100), 'Buy milk');
});

test('an empty chunk leaves the note as it is', () => {
  assert.equal(appendDictation('Buy milk', '   ', 100), 'Buy milk');
});

test('dictation stops at the note length limit', () => {
  assert.equal(appendDictation('12345', '6789', 7), '12345 6');
});
