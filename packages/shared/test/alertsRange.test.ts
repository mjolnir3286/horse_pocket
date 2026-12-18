import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_ALERTS_RANGE,
  alertsRangeOptions,
  alertsWindowEdge,
  isInAlertsWindow,
  normalizeAlertsRange,
} from '../src/core/alertsRange.ts';

test('alerts range: labels by direction, default 1 week, unsupported values fall back', () => {
  assert.deepEqual(alertsRangeOptions('forward').map((o) => o.label), ['Off', 'Next day', 'Next week', 'Next month', 'Next year']);
  assert.deepEqual(alertsRangeOptions('backward').map((o) => o.label), ['Off', 'Past day', 'Past week', 'Past month', 'Past year']);
  assert.equal(DEFAULT_ALERTS_RANGE, '1w');
  for (const bad of [undefined, null, 'all', 'day', 3, {}]) assert.equal(normalizeAlertsRange(bad), '1w');
  assert.equal(normalizeAlertsRange('off'), 'off');
  assert.equal(normalizeAlertsRange('1y'), '1y');
});

test('alerts range: forward and backward windows', () => {
  const now = new Date(2026, 11, 17, 12, 0);
  const day = 86_400_000;
  assert.equal(alertsWindowEdge('1d', now, 'forward'), now.getTime() + day);
  assert.equal(alertsWindowEdge('1w', now, 'backward'), now.getTime() - 7 * day);
  assert.equal(alertsWindowEdge('1m', now, 'forward'), new Date(2027, 0, 17, 12, 0).getTime());
  assert.equal(alertsWindowEdge('1y', now, 'backward'), new Date(2025, 11, 17, 12, 0).getTime());
  // Month ends clamp: Jan 31 + 1 month = Feb 28.
  assert.equal(alertsWindowEdge('1m', new Date(2027, 0, 31, 9), 'forward'), new Date(2027, 1, 28, 9).getTime());

  assert.equal(isInAlertsWindow(now.getTime() + 3 * day, '1w', now, 'forward'), true);
  assert.equal(isInAlertsWindow(now.getTime() + 9 * day, '1w', now, 'forward'), false);
  assert.equal(isInAlertsWindow(now.getTime() - 3 * day, '1w', now, 'backward'), true);
  assert.equal(isInAlertsWindow(now.getTime() - 9 * day, '1w', now, 'backward'), false);
  assert.equal(isInAlertsWindow(now.getTime() - day, 'off', now, 'backward'), false);
});
