import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDeletedAlertIds, mergeAlerts, sanitizeDeletedAlertIds } from '../src/core/alertsMerge.ts';

test('mergeAlerts: deleted candidates stay out, listed alerts keep read state, new ones are unread', () => {
  const current = [
    { id: 'a', read: true },
    { id: 'b', read: false },
  ];
  const candidates = [
    { id: 'c', read: false },
    { id: 'a', read: false },
    { id: 'b', read: false },
    { id: 'd', read: false },
  ];
  const result = mergeAlerts(current, candidates, ['d']);
  assert.deepEqual(result.alerts, [
    { id: 'c', read: false },
    { id: 'a', read: true },
    { id: 'b', read: false },
  ]);
  assert.deepEqual(result.added, [{ id: 'c', read: false }]);
  // A deleted alert that is somehow still listed is left as it is; only candidates are filtered.
  assert.deepEqual(mergeAlerts([{ id: 'x', read: true }], [], ['x']).alerts, [{ id: 'x', read: true }]);
  // Duplicate candidates are added once.
  assert.equal(mergeAlerts([], [{ id: 'n', read: false }, { id: 'n', read: false }], []).alerts.length, 1);
});

test('deleted IDs: add without duplicates, sanitize saved or imported lists', () => {
  assert.deepEqual(addDeletedAlertIds(['a'], ['a', 'b']), ['a', 'b']);
  assert.deepEqual(sanitizeDeletedAlertIds(['a', 1, '', 'a', 'b', null]), ['a', 'b']);
  assert.deepEqual(sanitizeDeletedAlertIds(undefined), []);
  assert.deepEqual(sanitizeDeletedAlertIds(['x'.repeat(300), 'ok']), ['ok']);
});
