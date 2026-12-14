import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildIcs, escapeText, foldLine, googleCalendarUrl, icsFileName } from './calendar.ts';
import type { StallEvent } from './events.ts';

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
const NOW = new Date(Date.UTC(2026, 11, 13, 12, 0, 0));

test('a one-off .ics has the required structure, CRLF endings and floating local time', () => {
  const ics = buildIcs(base, NOW);
  assert.equal(
    ics,
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Horse Pocket//Stall//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:abc-123@stall.horsepocket.com',
      'DTSTAMP:20261213T120000Z',
      'DTSTART:20270115T093000',
      'SUMMARY:Car registration',
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ].join('\r\n'),
  );
});

test('repeat, location and notes become RRULE, LOCATION and DESCRIPTION, with no VALARM', () => {
  const ics = buildIcs({ ...base, repeat: { freq: 'monthly', interval: 3 }, location: 'DMV, Main St; desk 2', notes: 'Bring:\ncard' }, NOW);
  const lines = ics.split('\r\n');
  assert.ok(lines.includes('LOCATION:DMV\\, Main St\\; desk 2'), ics);
  assert.ok(lines.includes('DESCRIPTION:Bring:\\ncard'));
  assert.ok(lines.includes('RRULE:FREQ=MONTHLY;INTERVAL=3'));
  assert.ok(!ics.includes('VALARM'));
  assert.ok(buildIcs({ ...base, repeat: { freq: 'weekly', interval: 1 } }, NOW).includes('RRULE:FREQ=WEEKLY\r\n'));
});

test('text escaping', () => {
  assert.equal(escapeText('a\\b;c,d\r\ne'), 'a\\\\b\\;c\\,d\\ne');
});

test('long lines fold at 75 octets without splitting characters', () => {
  const folded = foldLine(`SUMMARY:${'é'.repeat(60)}`);
  const parts = folded.split('\r\n');
  assert.ok(parts.length > 1);
  for (const [i, part] of parts.entries()) {
    assert.ok(new TextEncoder().encode(part).length <= 75);
    if (i > 0) assert.ok(part.startsWith(' '));
  }
  assert.equal(parts.map((p, i) => (i ? p.slice(1) : p)).join(''), `SUMMARY:${'é'.repeat(60)}`);
  const ics = buildIcs({ ...base, title: 'x'.repeat(200) }, NOW);
  for (const line of ics.split('\r\n')) assert.ok(new TextEncoder().encode(line).length <= 75);
});

test('file names are safe and short', () => {
  assert.equal(icsFileName('Car registration'), 'Car-registration.ics');
  assert.equal(icsFileName('../../etc/passwd:*?"<>|'), 'etc-passwd.ics');
  assert.equal(icsFileName('///'), 'stall-event.ics');
  assert.ok(icsFileName('a'.repeat(300)).length <= 54);
});

test('the Google Calendar link is prefilled, with location and recurrence', () => {
  const url = new URL(googleCalendarUrl({ ...base, repeat: { freq: 'yearly', interval: 1 }, location: 'DMV', notes: 'Bring card' }));
  assert.equal(url.origin + url.pathname, 'https://calendar.google.com/calendar/render');
  assert.equal(url.searchParams.get('action'), 'TEMPLATE');
  assert.equal(url.searchParams.get('text'), 'Car registration');
  assert.equal(url.searchParams.get('dates'), '20270115T093000/20270115T103000');
  assert.equal(url.searchParams.get('location'), 'DMV');
  assert.equal(url.searchParams.get('details'), 'Bring card');
  assert.equal(url.searchParams.get('recur'), 'RRULE:FREQ=YEARLY');
  const late = new URL(googleCalendarUrl({ ...base, time: '23:30' }));
  assert.equal(late.searchParams.get('dates'), '20270115T233000/20270116T003000');
  assert.equal(new URL(googleCalendarUrl(base)).searchParams.has('recur'), false);
});

test('an all-day event exports as a date, one day long without an end', () => {
  const e = { ...base, time: '' };
  const ics = buildIcs(e, NOW);
  assert.match(ics, /\r\nDTSTART;VALUE=DATE:20270115\r\nDTEND;VALUE=DATE:20270116\r\n/);
  assert.equal(new URL(googleCalendarUrl(e)).searchParams.get('dates'), '20270115/20270116');
});

test('a multi-day all-day event ends the day after its last day', () => {
  const e = { ...base, time: '', endDate: '2027-01-18' };
  assert.match(buildIcs(e, NOW), /DTEND;VALUE=DATE:20270119/);
  assert.equal(new URL(googleCalendarUrl(e)).searchParams.get('dates'), '20270115/20270119');
});

test('a timed event with an end writes DTEND and the Google end', () => {
  const sameDay = { ...base, endTime: '11:00' };
  assert.match(buildIcs(sameDay, NOW), /\r\nDTEND:20270115T110000\r\n/);
  assert.equal(new URL(googleCalendarUrl(sameDay)).searchParams.get('dates'), '20270115T093000/20270115T110000');
  const trip = { ...base, endDate: '2027-01-17', endTime: '16:00', repeat: { freq: 'yearly' as const, interval: 1 } };
  const ics = buildIcs(trip, NOW);
  assert.match(ics, /\r\nDTEND:20270117T160000\r\n/);
  assert.match(ics, /RRULE:FREQ=YEARLY/);
  assert.equal(new URL(googleCalendarUrl(trip)).searchParams.get('dates'), '20270115T093000/20270117T160000');
});

test('a timed event without an end keeps its old output', () => {
  assert.doesNotMatch(buildIcs(base, NOW), /DTEND/);
  assert.equal(new URL(googleCalendarUrl(base)).searchParams.get('dates'), '20270115T093000/20270115T103000');
});
