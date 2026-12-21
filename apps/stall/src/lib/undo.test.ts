import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { StallEvent } from './events.ts';
import type { StallAlert } from './alerts.ts';
import {
  captureDeletedEvent,
  captureRemovedAlerts,
  forgetRemovedAlertIds,
  restoreDeletedEvent,
  restoreEventAlerts,
  restoreEventDeletedIds,
  restoreRemovedAlerts,
} from './undo.ts';

const event = (id: string): StallEvent => ({ id, title: id, date: '2026-12-20', time: '10:00', repeat: null, endDate: '', endTime: '', location: '', notes: '', color: '#4f6fd8' });
const alert = (eventId: string, at: number, read = false): StallAlert => ({ id: eventId + '@' + at, eventId, at, read, createdAt: '2026-12-19T00:00:00.000Z' });

test('Undo puts a deleted event back with its alerts and deleted alert IDs', () => {
  const data = { events: [event('a'), event('b'), event('c')] };
  const alerts = [alert('a', 1), alert('b', 2, true), alert('c', 3)];
  const deletedIds = ['b@2', 'c@9'];
  const deleted = captureDeletedEvent(data, 'b', alerts, deletedIds)!;
  const after = { events: data.events.filter((e) => e.id !== 'b') };
  // While deleted, the event's alert and deleted ID get dropped.
  const alertsWhile = alerts.filter((a) => a.eventId !== 'b');
  const idsWhile = ['c@9'];
  assert.deepEqual(restoreDeletedEvent(after, deleted), data);
  assert.deepEqual(restoreEventAlerts(alertsWhile, deleted), alerts);
  assert.deepEqual(restoreEventDeletedIds(idsWhile, deleted).sort(), [...deletedIds].sort());
  assert.equal(restoreDeletedEvent(data, deleted), data);
  assert.equal(captureDeletedEvent(data, 'nope', alerts, deletedIds), null);
});

test('Undo restores a deleted alert and lets checks list it again', () => {
  const alerts = [alert('a', 1), alert('b', 2), alert('c', 3)];
  const removed = captureRemovedAlerts(alerts, new Set(['b@2']));
  const after = alerts.filter((a) => a.id !== 'b@2');
  assert.deepEqual(restoreRemovedAlerts(after, removed), alerts);
  assert.deepEqual(forgetRemovedAlertIds(['x@1', 'b@2'], removed), ['x@1']);
});

test('Undo restores every alert removed by Clear read, in order', () => {
  const alerts = [alert('a', 1, true), alert('b', 2), alert('c', 3, true), alert('d', 4, true)];
  const read = new Set(alerts.filter((a) => a.read).map((a) => a.id));
  const removed = captureRemovedAlerts(alerts, read);
  const after = alerts.filter((a) => !a.read);
  assert.deepEqual(restoreRemovedAlerts(after, removed), alerts);
  assert.deepEqual(forgetRemovedAlertIds([...read, 'z@1'], removed), ['z@1']);
});
