import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DATA_KEY, NOTE_MAX_LENGTH, sanitizeData } from './data.ts';

test('sanitizeData keeps known fields only', () => {
  assert.deepEqual(sanitizeData({ note: 'hi', extra: 1, __proto__: { x: 1 } }), { note: 'hi' });
});

test('sanitizeData fixes wrong types and long text, and refuses non-objects', () => {
  assert.deepEqual(sanitizeData({ note: 5 }), { note: '' });
  assert.equal(sanitizeData({ note: 'x'.repeat(NOTE_MAX_LENGTH + 10) })?.note.length, NOTE_MAX_LENGTH);
  assert.equal(sanitizeData(null), null);
  assert.equal(sanitizeData([]), null);
});

test('storage key starts with the app prefix, so Reset app data clears it', () => {
  assert.ok(DATA_KEY.startsWith('my-app_'));
});
