import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildIcs, escapeText, foldLine, googleCalendarUrl, icsFileName, trigger } from './calendar.ts';
import type { StallEvent } from './events.ts';

const base: StallEvent = {
  id: 'abc-123',
  title: 'Car registration',
  date: '2027-01-15',
  time: '09:30',
  repeat: null,
  location: '',
  notes: '',
  color: '#4f6fd8',
  reminder: null,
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

test('repeat, location, notes and reminder become RRULE, LOCATION, DESCRIPTION and VALARM', () => {
  const ics = buildIcs({ ...base, repeat: { freq: 'monthly', interval: 3 }, location: 'DMV, Main St; desk 2', notes: 'Bring:\ncard', reminder: 1440 }, NOW);
  const lines = ics.split('\r\n');
  assert.ok(lines.includes('LOCATION:DMV\\, Main St\\; desk 2'), ics);
  assert.ok(lines.includes('DESCRIPTION:Bring:\\ncard'));
  assert.ok(lines.includes('RRULE:FREQ=MONTHLY;INTERVAL=3'));
  assert.ok(lines.includes('BEGIN:VALARM'));
  assert.ok(lines.includes('TRIGGER:-P1D'));
  assert.ok(buildIcs({ ...base, repeat: { freq: 'weekly', interval: 1 } }, NOW).includes('RRULE:FREQ=WEEKLY\r\n'));
});

test('text escaping and reminder triggers', () => {
  assert.equal(escapeText('a\\b;c,d\r\ne'), 'a\\\\b\\;c\\,d\\ne');
  assert.equal(trigger(0), 'PT0S');
  assert.equal(trigger(30), '-PT30M');
  assert.equal(trigger(120), '-PT2H');
  assert.equal(trigger(10080), '-P7D');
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
  const url = new URL(googleCalendarUrl({ ...base, repeat: { freq: 'yearly', interval: 1 }, location: 'DMV', notes: 'Bring card', reminder: 60 }));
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
