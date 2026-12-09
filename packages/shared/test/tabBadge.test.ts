import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatTabBadge } from '../src/ui/tabBadge.ts';

test('formatTabBadge hides missing, zero and negative counts', () => {
  assert.equal(formatTabBadge(undefined), null);
  assert.equal(formatTabBadge(null), null);
  assert.equal(formatTabBadge(0), null);
  assert.equal(formatTabBadge(-3), null);
  assert.equal(formatTabBadge(Number.NaN), null);
  assert.equal(formatTabBadge(Number.POSITIVE_INFINITY), null);
});

test('formatTabBadge shows the count up to 99 and 99+ above', () => {
  assert.equal(formatTabBadge(1), '1');
  assert.equal(formatTabBadge(42), '42');
  assert.equal(formatTabBadge(99), '99');
  assert.equal(formatTabBadge(100), '99+');
  assert.equal(formatTabBadge(1234), '99+');
  assert.equal(formatTabBadge(2.7), '2');
});
