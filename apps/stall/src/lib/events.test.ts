import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  autoColor,
  endBeforeStart,
  formatListed,
  partsOf,
  titleSuggestions,
  historyList,
  isDueSoon,
  nextOccurrence,
  rangeEnd,
  repeatLabel,
  toMs,
  upcomingList,
  type Repeat,
  type StallEvent,
} from './events.ts';
import { EMPTY_DATA, sanitizeAlerted, sanitizeData } from './data.ts';
import { alertBody, alertCandidates, pruneAlertItems, pruneDeletedAlertIds, sanitizeAlertItems } from './alerts.ts';
import { mergeAlerts } from '../../../../packages/shared/published/0.29.1/src/core/alertsMerge.ts';

let n = 0;
function ev(date: string, time: string, repeat: Repeat | null = null, extra: Partial<StallEvent> = {}): StallEvent {
  return { id: `e${++n}`, title: `Event ${n}`, date, time, endDate: '', endTime: '', repeat, location: '', notes: '', color: '#4f6fd8', ...extra };
}
const next = (e: StallEvent, now: string) => {
  const p = nextOccurrence(e, new Date(now));
  return p ? new Date(toMs(p)) : null;
};
const iso = (d: Date | null) =>
  d && `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

test('a one-off event has its own date until it passes', () => {
  const e = ev('2026-12-20', '09:00');
  assert.equal(iso(next(e, '2026-12-13T10:00')), '2026-12-20 09:00');
  assert.equal(iso(next(e, '2026-12-20T09:00')), '2026-12-20 09:00', 'at the time it is still upcoming');

  assert.equal(next(e, '2026-12-20T09:01'), null);
});

test('daily, weekly and every-N repeats find the next date', () => {
  assert.equal(iso(next(ev('2026-12-01', '08:00', { freq: 'daily', interval: 1 }), '2026-12-13T10:00')), '2026-12-14 08:00');
  assert.equal(iso(next(ev('2026-12-01', '08:00', { freq: 'daily', interval: 3 }), '2026-12-13T10:00')), '2026-12-16 08:00');
  assert.equal(iso(next(ev('2026-12-01', '08:00', { freq: 'weekly', interval: 2 }), '2026-12-13T10:00')), '2026-12-15 08:00');
  assert.equal(iso(next(ev('2027-01-05', '08:00', { freq: 'weekly', interval: 1 }), '2026-12-13T10:00')), '2027-01-05 08:00', 'future start');
});

test('hourly repeats roll over midnight', () => {
  assert.equal(iso(next(ev('2026-12-13', '01:30', { freq: 'hourly', interval: 6 }), '2026-12-13T20:00')), '2026-12-14 01:30');
});

test('monthly and yearly repeats skip dates that do not exist', () => {
  assert.equal(iso(next(ev('2026-01-31', '09:00', { freq: 'monthly', interval: 1 }), '2026-02-01T00:00')), '2026-03-31 09:00');
  assert.equal(iso(next(ev('2026-01-15', '09:00', { freq: 'monthly', interval: 3 }), '2026-05-01T00:00')), '2026-07-15 09:00');
  assert.equal(iso(next(ev('2024-02-29', '09:00', { freq: 'yearly', interval: 1 }), '2025-01-01T00:00')), '2028-02-29 09:00');
});

test('long-running repeats stay quick and correct', () => {
  assert.equal(iso(next(ev('1990-01-01', '06:00', { freq: 'hourly', interval: 1 }), '2026-12-13T10:30')), '2026-12-13 11:00');
});

test('Upcoming lists next dates in order within the range and search; History lists past one-offs newest first', () => {
  const now = new Date('2026-12-13T10:00');
  const soon = ev('2026-12-13', '18:00', null, { title: 'Oil change' });
  const weekly = ev('2026-12-01', '08:00', { freq: 'weekly', interval: 1 }, { title: 'Bins' });
  const far = ev('2027-03-01', '08:00', null, { location: 'Garage' });
  const past = ev('2026-12-10', '08:00');
  const older = ev('2026-11-01', '08:00');
  const all = [far, weekly, soon, past, older];
  assert.deepEqual(upcomingList(all, now, 'all', '').map((x) => x.event.title), ['Oil change', 'Bins', far.title]);
  assert.deepEqual(upcomingList(all, now, 'day', '').map((x) => x.event.title), ['Oil change']);
  assert.deepEqual(upcomingList(all, now, 'all', 'garage').map((x) => x.event.title), [far.title]);
  assert.deepEqual(historyList(all, now, '').map((x) => x.event.id), [past.id, older.id]);
});

test('ranges and due soon', () => {
  const now = new Date('2026-01-31T10:00');
  assert.equal(new Date(rangeEnd('month', now)).getMonth(), 1);
  assert.equal(new Date(rangeEnd('month', now)).getDate(), 28);
  assert.equal(isDueSoon({ event: ev('2026-02-01', '09:00'), when: { y: 2026, m: 2, d: 1, h: 9, min: 0 } }, now), true);
  assert.equal(isDueSoon({ event: ev('2026-02-02', '09:00'), when: { y: 2026, m: 2, d: 2, h: 9, min: 0 } }, now), false);
});

test('repeat labels and automatic colors', () => {
  assert.equal(repeatLabel({ freq: 'weekly', interval: 2 }), 'Every 2 weeks');
  assert.equal(repeatLabel({ freq: 'monthly', interval: 1 }), 'Monthly');
  assert.equal(autoColor([]), '#4f6fd8');
  assert.equal(autoColor([{ color: '#4f6fd8' }]), '#2f9e8f');
});

test('sanitizeData keeps known fields, drops bad events and duplicate ids', () => {
  const good = ev('2026-12-20', '09:00', { freq: 'weekly', interval: 2 }, { location: 'Shop' });
  const data = sanitizeData({
    events: [{ ...good, extra: 1, reminder: 1440 }, { ...good }, { ...good, id: 'bad', date: '2026-02-30' }, { ...good, id: 'x', title: '' }, 'junk'],
    settings: { defaultReminder: 60 },
    other: true,
  });
  assert.deepEqual(data, { events: [good] }, 'old reminder fields and settings are dropped');
  assert.deepEqual(sanitizeData({ events: [], settings: { defaultReminder: 7 } }), EMPTY_DATA);
  assert.equal(sanitizeData(null), null);
  assert.equal(sanitizeData({ note: '' }), null);
});

test('alerts: candidates are the events in the alerts window; deleted ones stay out and listed ones keep read state', () => {
  const now = new Date('2026-12-13T10:00');
  const soon = ev('2026-12-13', '18:00', null, { title: 'Oil change' });
  const far = ev('2027-03-01', '08:00');
  const weekEnd = new Date('2026-12-20T10:00').getTime();
  const first = alertCandidates([soon, far], now, weekEnd);
  assert.deepEqual(first.map((x) => x.eventId), [soon.id]);
  const merged = mergeAlerts([], first, []);
  assert.equal(merged.alerts.length, 1);
  // Checking again keeps the listed alert and its read state.
  const read = merged.alerts.map((r) => ({ ...r, read: true }));
  assert.deepEqual(mergeAlerts(read, first, []).alerts, read);
  // A deleted alert doesn't come back.
  assert.deepEqual(mergeAlerts([], first, [first[0].id]).alerts, []);
  // A wider range brings in the farther event.
  assert.equal(alertCandidates([soon, far], now, Infinity).length, 2);
  // A repeating event alerts again for its next occurrence (a new occurrence key).
  const weekly = ev('2026-12-14', '08:00', { freq: 'weekly', interval: 1 });
  const w1 = mergeAlerts([], alertCandidates([weekly], now, Infinity), []).alerts;
  const later = alertCandidates([weekly], new Date('2026-12-15T10:00'), Infinity);
  assert.equal(mergeAlerts(w1, later, []).added.length, 1);
});

test('alert rows: past or deleted events are pruned from the list and the deleted IDs', () => {
  const now = new Date('2026-12-13T10:00');
  const soon = ev('2026-12-13', '18:00', null, { title: 'Oil change' });
  const rows = alertCandidates([soon], now, Infinity);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].read, false);
  assert.equal(pruneAlertItems(rows, [soon], new Date('2026-12-13T17:00')).length, 1);
  assert.equal(pruneAlertItems(rows, [soon], new Date('2026-12-13T19:00')).length, 0);
  assert.equal(pruneAlertItems(rows, [], now).length, 0);
  assert.deepEqual(pruneDeletedAlertIds([rows[0].id], [soon], new Date('2026-12-13T17:00')), [rows[0].id]);
  assert.deepEqual(pruneDeletedAlertIds([rows[0].id], [soon], new Date('2026-12-13T19:00')), []);
  assert.deepEqual(sanitizeAlertItems([{ ...rows[0] }, { id: 'x', eventId: 'y', at: 1 }, 'junk']).map((r) => r.id), [rows[0].id]);
});

test('alert text and stored alert list sanitizing', () => {
  const now = new Date('2026-12-13T10:00');
  const a = { event: ev('2026-12-14', '09:00', null, { title: 'A' }), when: { y: 2026, m: 12, d: 14, h: 9, min: 0 } };
  const b = { ...a, event: { ...a.event, title: 'B' } };
  assert.equal(alertBody([a]), 'A is coming up.');
  assert.equal(alertBody([a, b]), 'A and 1 more is coming up.');
  assert.equal(alertBody([a, b, b]), 'A and 2 more are coming up.');
  assert.deepEqual(sanitizeAlerted([{ key: 'e1@1797253200000', at: 1797253200000 }, { key: '__proto__@1', at: 1 }, { key: 'e2@x', at: 2 }, 'junk']), [
    { key: 'e1@1797253200000', at: 1797253200000 },
  ]);
  assert.deepEqual(sanitizeAlerted(undefined), []);
  assert.ok(now);
});

test('sanitizer: old backups load, all-day and end fields are kept, bad or backwards ends are dropped', () => {
  const old = { id: 'old1', title: 'Old', date: '2026-12-20', time: '09:00', repeat: null, location: '', notes: '', color: '#4f6fd8' };
  assert.deepEqual(sanitizeData({ events: [old] })?.events[0], { ...old, endDate: '', endTime: '' });
  const allDay = sanitizeData({ events: [{ ...old, id: 'a1', time: '', endDate: '2026-12-22' }] })?.events[0];
  assert.equal(allDay?.time, '');
  assert.equal(allDay?.endDate, '2026-12-22');
  const backwards = sanitizeData({ events: [{ ...old, id: 'b1', endDate: '2026-12-19' }] })?.events[0];
  assert.equal(backwards?.endDate, '');
  const bad = sanitizeData({ events: [{ ...old, id: 'c1', endDate: '2026-02-30', endTime: '99:00' }] })?.events[0];
  assert.equal(bad?.endDate, '');
  assert.equal(bad?.endTime, '');
  assert.equal(sanitizeData({ events: [{ ...old, id: 'd1', time: '25:00' }] })?.events.length, 0);
});

test('all-day and multi-day events stay upcoming through their last day and show a range', () => {
  const allDay = ev('2026-12-20', '');
  assert.equal(iso(next(allDay, '2026-12-20T23:00')), '2026-12-20 00:00');
  assert.equal(next(allDay, '2026-12-21T00:00'), null);
  assert.equal(historyList([allDay], new Date('2026-12-20T23:00'), '').length, 0);
  assert.equal(historyList([allDay], new Date('2026-12-21T00:00'), '').length, 1);
  const trip = ev('2026-12-20', '08:00', null, { endDate: '2026-12-23', endTime: '18:00' });
  assert.equal(iso(next(trip, '2026-12-22T12:00')), '2026-12-20 08:00');
  assert.equal(next(trip, '2026-12-23T18:30'), null);
  const p = nextOccurrence(trip, new Date('2026-12-22T12:00'))!;
  assert.match(formatListed({ event: trip, when: p }), / – /);
  assert.match(formatListed({ event: allDay, when: partsOf(allDay) }), /All day$/);
  assert.equal(endBeforeStart({ date: '2026-12-20', time: '10:00', endDate: '', endTime: '09:00' }), true);
  assert.equal(endBeforeStart({ date: '2026-12-20', time: '', endDate: '2026-12-20', endTime: '' }), false);
});

test('title suggestions: matching, deduped, most recent first', () => {
  const list = [
    ev('2026-01-01', '09:00', null, { title: 'Oil change', location: 'Old shop' }),
    ev('2026-02-01', '09:00', null, { title: 'Dentist' }),
    ev('2026-03-01', '09:00', null, { title: 'oil change', location: 'New shop' }),
    ev('2026-04-01', '09:00', null, { title: 'Oil filter' }),
  ];
  const s = titleSuggestions(list, 'oil');
  assert.deepEqual(s.map((e) => e.title), ['Oil filter', 'oil change']);
  assert.equal(s[1].location, 'New shop');
  assert.deepEqual(titleSuggestions(list, 'Oil filter'), []);
  assert.deepEqual(titleSuggestions(list, '  '), []);
});
