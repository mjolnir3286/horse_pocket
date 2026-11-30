import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FailureBreaker } from './tvmazeClient.ts';

test('FailureBreaker opens after the limit of straight failures', () => {
  const breaker = new FailureBreaker(3);
  breaker.recordFailure();
  breaker.recordFailure();
  assert.equal(breaker.open, false);
  breaker.recordFailure();
  assert.equal(breaker.open, true);
});

test('FailureBreaker resets the count on a success', () => {
  const breaker = new FailureBreaker(3);
  breaker.recordFailure();
  breaker.recordFailure();
  breaker.recordSuccess();
  breaker.recordFailure();
  breaker.recordFailure();
  assert.equal(breaker.open, false);
});
