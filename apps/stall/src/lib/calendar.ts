/**
 * "Add to calendar": an RFC 5545 `.ics` file and a Google Calendar prefilled link. One-way only.
 * Pure TypeScript, so `node --test` can run it.
 */
import { isAllDay, occurrenceEnd, partsOf, type Parts, type Repeat, type StallEvent } from './events.ts';

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** Local date-time as `YYYYMMDDTHHMMSS` (floating time, so the calendar keeps the wall-clock time). */
export function stamp(p: Parts): string {
  return `${pad(p.y, 4)}${pad(p.m)}${pad(p.d)}T${pad(p.h)}${pad(p.min)}00`;
}

/** Local date as `YYYYMMDD`, for all-day events. */
export function dateStamp(p: Parts): string {
  return `${pad(p.y, 4)}${pad(p.m)}${pad(p.d)}`;
}

function utcStamp(d: Date): string {
  return `${pad(d.getUTCFullYear(), 4)}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

/** Escapes a TEXT value: backslash, semicolon, comma, and line breaks (RFC 5545 section 3.3.11). */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/[^\P{Cc}\n\t]|\u007f/gu, '');
}

const encoder = new TextEncoder();

/** Folds a content line at 75 octets, never splitting a character; continuation lines start with a space. */
export function foldLine(line: string): string {
  const out: string[] = [];
  let current = '';
  let bytes = 0;
  let limit = 75;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    if (bytes + size > limit) {
      out.push(current);
      current = '';
      bytes = 0;
      limit = 74; // the leading space counts
    }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join('\r\n ');
}

export function rrule(repeat: Repeat): string {
  return `RRULE:FREQ=${repeat.freq.toUpperCase()}${repeat.interval > 1 ? `;INTERVAL=${repeat.interval}` : ''}`;
}

/**
 * DTSTART and DTEND. All-day events use `VALUE=DATE`, with DTEND the day after the last day.
 * Timed events write DTEND only when an end is set.
 */
function startEndLines(event: StallEvent): string[] {
  const start = partsOf(event);
  const end = occurrenceEnd(event, start);
  if (isAllDay(event)) return [`DTSTART;VALUE=DATE:${dateStamp(start)}`, `DTEND;VALUE=DATE:${dateStamp(end!)}`];
  return [`DTSTART:${stamp(start)}`, ...(end ? [`DTEND:${stamp(end)}`] : [])];
}

/** Google `dates`: all-day uses date-only values with an exclusive end; timed without an end keeps one hour. */
function googleDates(event: StallEvent): string {
  const start = partsOf(event);
  const end = occurrenceEnd(event, start);
  if (isAllDay(event)) return `${dateStamp(start)}/${dateStamp(end!)}`;
  return `${stamp(start)}/${stamp(end ?? plusHour(start))}`;
}

export function buildIcs(event: StallEvent, now: Date = new Date()): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Horse Pocket//Stall//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${event.id.replace(/[^A-Za-z0-9-]/g, '')}@stall.horsepocket.com`,
    `DTSTAMP:${utcStamp(now)}`,
    ...startEndLines(event),
    `SUMMARY:${escapeText(event.title)}`,
  ];
  if (event.location) lines.push(`LOCATION:${escapeText(event.location)}`);
  if (event.notes) lines.push(`DESCRIPTION:${escapeText(event.notes)}`);
  if (event.repeat) lines.push(rrule(event.repeat));
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

export const FILE_NAME_MAX = 50;

/** A safe, short file name from the title: letters, digits, spaces, dashes and underscores only. */
export function icsFileName(title: string): string {
  const base = title
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N} _-]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, FILE_NAME_MAX)
    .trim()
    .replace(/ /g, '-');
  return `${base || 'stall-event'}.ics`;
}

/** One hour after a local date-time, rolling over midnight. */
function plusHour(p: Parts): Parts {
  const d = new Date(p.y, p.m - 1, p.d, p.h + 1, p.min);
  return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), min: d.getMinutes() };
}

/**
 * Google Calendar "add event" link. `recur` carries the RRULE. No reminder is set; the calendar app uses its own default.
 */
export function googleCalendarUrl(event: StallEvent): string {
  const params = new URLSearchParams();
  params.set('action', 'TEMPLATE');
  params.set('text', event.title);
  params.set('dates', googleDates(event));
  if (event.notes) params.set('details', event.notes);
  if (event.location) params.set('location', event.location);
  if (event.repeat) params.set('recur', rrule(event.repeat));
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
