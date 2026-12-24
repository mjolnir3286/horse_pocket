import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildIcs } from './calendar.ts';
import { parseIcs, unfoldLines, unescapeText } from './icsImport.ts';
import { applyMerge, eventFingerprint, importMessage, mergeEvents, parseImportText, shareFileText, shareFilename } from './shareImport.ts';
import { MAX_EVENTS, type StallEvent } from './events.ts';

let n = 0;
const ids = () => 'id-' + ++n;

const base: StallEvent = {
  id: 'abc-123',
  title: 'Car registration',
  date: '2027-01-15',
  time: '09:30',
  endDate: '',
  endTime: '',
  repeat: null,
  location: '',
  notes: '',
  color: '#4f6fd8',
};

const cal = (...lines: string[]) => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...lines, 'END:VCALENDAR'].join('\r\n') + '\r\n';
const vevent = (...lines: string[]) => ['BEGIN:VEVENT', ...lines, 'END:VEVENT'];

test('unfolds lines folded with CRLF, LF or CR plus space or tab', () => {
  assert.deepEqual(unfoldLines('A:one\r\n two\nB:x\n\ty\rC:z\r\tq'), ['A:onetwo', 'B:xy', 'C:zq']);
});

test('unescapes text', () => {
  assert.equal(unescapeText('a\\, b\\; c\\\\ d\\ne\\Nf'), 'a, b; c\\ d\ne\nf');
});

test('reads one timed event with location, notes and escaped text', () => {
  const ics = cal(...vevent('DTSTART:20270115T093000', 'DTEND:20270115T103000', 'SUMMARY:Dentist\\, check\\; up', 'LOCATION:Oak Dental', 'DESCRIPTION:Bring card\\nCall first'));
  const [e] = parseIcs(ics, ids)!;
  assert.equal(e.title, 'Dentist, check; up');
  assert.equal(e.date, '2027-01-15');
  assert.equal(e.time, '09:30');
  assert.equal(e.endDate, '2027-01-15');
  assert.equal(e.endTime, '10:30');
  assert.equal(e.location, 'Oak Dental');
  assert.equal(e.notes, 'Bring card\nCall first');
});

test('reads several events, skipping nested VALARM properties', () => {
  const ics = cal(
    ...vevent('DTSTART:20270115T093000', 'SUMMARY:One', 'BEGIN:VALARM', 'DESCRIPTION:Alarm text', 'TRIGGER:-PT15M', 'END:VALARM'),
    ...vevent('DTSTART:20270116T110000', 'SUMMARY:Two')
  );
  const events = parseIcs(ics, ids)!;
  assert.deepEqual(events.map((e) => [e.title, e.notes]), [['One', ''], ['Two', '']]);
  assert.notEqual(events[0].id, events[1].id);
});

test('folded summary lines are joined', () => {
  const ics = cal(...vevent('DTSTART:20270115T093000', 'SUMMARY:A very long tit', ' le here'));
  assert.equal(parseIcs(ics, ids)![0].title, 'A very long title here');
});

test('all-day single day drops the exclusive DTEND, multi-day keeps an inclusive end', () => {
  const one = parseIcs(cal(...vevent('DTSTART;VALUE=DATE:20270115', 'DTEND;VALUE=DATE:20270116', 'SUMMARY:Holiday')), ids)![0];
  assert.deepEqual([one.time, one.date, one.endDate], ['', '2027-01-15', '']);
  const many = parseIcs(cal(...vevent('DTSTART;VALUE=DATE:20271230', 'DTEND;VALUE=DATE:20270102'.replace('20270102', '20270102'), 'SUMMARY:Trip')), ids)![0];
  assert.equal(many.endDate, '');
  const trip = parseIcs(cal(...vevent('DTSTART;VALUE=DATE:20261230', 'DTEND;VALUE=DATE:20270102', 'SUMMARY:Trip')), ids)![0];
  assert.deepEqual([trip.date, trip.time, trip.endDate, trip.endTime], ['2026-12-30', '', '2027-01-01', '']);
  const bare = parseIcs(cal(...vevent('DTSTART:20270115', 'SUMMARY:Bare date')), ids)![0];
  assert.equal(bare.time, '');
});

test('TZID keeps the wall-clock time and UTC is converted to local time', () => {
  const tz = parseIcs(cal(...vevent('DTSTART;TZID=America/New_York:20270115T093000', 'SUMMARY:Zoned')), ids)![0];
  assert.deepEqual([tz.date, tz.time], ['2027-01-15', '09:30']);
  const utc = parseIcs(cal(...vevent('DTSTART:20270115T143000Z', 'DTEND:20270115T153000Z', 'SUMMARY:Utc')), ids)![0];
  const start = new Date(Date.UTC(2027, 0, 15, 14, 30));
  const pad = (x: number) => String(x).padStart(2, '0');
  assert.equal(utc.date, start.getFullYear() + '-' + pad(start.getMonth() + 1) + '-' + pad(start.getDate()));
  assert.equal(utc.time, pad(start.getHours()) + ':' + pad(start.getMinutes()));
});

test('RRULE maps to repeat, with and without INTERVAL, and unknown frequencies are ignored', () => {
  const r = (rule: string) => parseIcs(cal(...vevent('DTSTART:20270115T093000', 'SUMMARY:R', 'RRULE:' + rule)), ids)![0].repeat;
  assert.deepEqual(r('FREQ=WEEKLY'), { freq: 'weekly', interval: 1 });
  assert.deepEqual(r('FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=15'), { freq: 'monthly', interval: 3 });
  assert.deepEqual(r('FREQ=HOURLY;INTERVAL=2'), { freq: 'hourly', interval: 2 });
  assert.equal(r('FREQ=SECONDLY'), null);
});

test('a missing summary becomes Untitled event, and cancelled events are left out', () => {
  const events = parseIcs(cal(...vevent('DTSTART:20270115T093000'), ...vevent('DTSTART:20270115T093000', 'SUMMARY:Gone', 'STATUS:CANCELLED')), ids)!;
  assert.deepEqual(events.map((e) => e.title), ['Untitled event']);
});

test('malformed, empty and non-calendar input returns null', () => {
  assert.equal(parseIcs('', ids), null);
  assert.equal(parseIcs('hello', ids), null);
  assert.equal(parseIcs(cal('X-WR-CALNAME:Empty'), ids), null);
  assert.equal(parseIcs(cal(...vevent('SUMMARY:No start')), ids), null);
  assert.equal(parseIcs(cal(...vevent('DTSTART:not-a-date', 'SUMMARY:Bad')), ids), null);
});

test('round-trips Stall .ics files from buildIcs', () => {
  const cases: StallEvent[] = [
    base,
    { ...base, time: '', endDate: '', title: 'All day' },
    { ...base, time: '', endDate: '2027-01-18', title: 'Trip, long; one' },
    { ...base, endDate: '2027-01-16', endTime: '01:00', repeat: { freq: 'monthly', interval: 2 }, location: 'A, B', notes: 'Line 1\nLine 2 with a very long text '.repeat(4) },
    { ...base, repeat: { freq: 'yearly', interval: 1 } },
  ];
  for (const event of cases) {
    const [back] = parseIcs(buildIcs(event), () => event.id)!;
    assert.deepEqual({ ...back, color: event.color }, event, event.title);
  }
});

const ev = (over: Partial<StallEvent>): StallEvent => ({ ...base, ...over });

test('merge adds new events, skips duplicates by id or details, and keeps existing events', () => {
  const existing = [ev({ id: 'a' }), ev({ id: 'b', title: 'Other' })];
  const incoming = [
    ev({ id: 'a', title: 'Changed title' }),
    ev({ id: 'x', title: '  car   REGISTRATION ' }),
    ev({ id: 'y', title: 'New one' }),
    ev({ id: 'z', title: 'New one' }),
  ];
  const result = mergeEvents(existing, incoming);
  assert.equal(result.added, 1);
  assert.equal(result.duplicates, 3);
  assert.deepEqual(result.events.slice(0, 2), existing);
  assert.equal(result.events[2].title, 'New one');
  assert.equal(importMessage(result), 'Added 1 event (3 already in Stall).');
  assert.equal(importMessage(mergeEvents(existing, [ev({ id: 'q' })])), 'Every event in that file is already in Stall.');
  assert.notEqual(eventFingerprint(ev({})), eventFingerprint(ev({ time: '' })));
});

test('merge respects MAX_EVENTS', () => {
  const existing = Array.from({ length: MAX_EVENTS - 1 }, (_, i) => ev({ id: 'e' + i, title: 'E' + i }));
  const result = mergeEvents(existing, [ev({ id: 'n1', title: 'N1' }), ev({ id: 'n2', title: 'N2' })]);
  assert.equal(result.events.length, MAX_EVENTS);
  assert.equal(result.added, 1);
  assert.equal(result.skipped, 1);
  assert.equal(importMessage(result), 'Added 1 event (1 skipped).');
});

test('parses shared Stall JSON, .ics, and leaves backups to the menu', () => {
  const shared = parseImportText(shareFileText([base]))!;
  assert.ok(shared.ok && shared.kind === 'events' && shared.events.length === 1);
  const ics = parseImportText(buildIcs(base), ids)!;
  assert.ok(ics.ok && ics.kind === 'events' && ics.events[0].title === base.title);
  assert.equal(parseImportText(JSON.stringify({ format: "horse-pocket-backup", version: 1, apps: { stall: { version: 1, data: { events: [base] } } } })), null);
  assert.equal(parseImportText('{"format":"horse-pocket-backup-encrypted"}'), null);
  assert.equal(parseImportText('not json'), null);
  const bad = parseImportText('{"events":[{"title":"x"}]}')!;
  assert.equal(bad.ok, false);
  const applied = applyMerge({ events: [base] }, [ev({ id: 'new', title: 'Fresh' })]);
  assert.equal(applied.data.events.length, 2);
});

test('share file names', () => {
  const now = new Date(2026, 11, 24);
  assert.equal(shareFilename([ev({ title: 'Dentist: 2 PM!' })], now), 'hp-stall-event-dentist-2-pm-2026-12-24.json');
  assert.equal(shareFilename([base, base], now), 'hp-stall-events-2026-12-24.json');
});
