/**
 * Reading calendar files (.ics) shared into Stall, and merging imported events additively.
 * Pure TypeScript, so `node --test` can run it.
 */
import { FREQS, MAX_EVENTS, MAX_INTERVAL, dateString, isValidDate, timeString, type Freq, type Repeat, type StallEvent } from './events.ts';
import { sanitizeEvent } from './data.ts';

export const IMPORT_UNREADABLE = "File couldn't be read.";

/** Joins folded content lines (RFC 5545 section 3.1): a line break followed by a space or tab continues the line. */
export function unfoldLines(text: string): string[] {
  return text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n|\r|\n/g, '\n')
    .replace(/\n[ \t]/g, '')
    .split('\n');
}

interface ContentLine {
  name: string;
  params: Record<string, string>;
  value: string;
}

/** Splits `NAME;PARAM=value:VALUE`, keeping colons and semicolons inside quoted parameter values. */
function parseLine(line: string): ContentLine | null {
  let quoted = false;
  let colon = -1;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') quoted = !quoted;
    else if (ch === ':' && !quoted) {
      colon = i;
      break;
    }
  }
  if (colon < 0) return null;
  const head = line.slice(0, colon);
  const parts: string[] = [];
  let current = '';
  quoted = false;
  for (const ch of head) {
    if (ch === '"') quoted = !quoted;
    else if (ch === ';' && !quoted) {
      parts.push(current);
      current = '';
      continue;
    }
    current += ch;
  }
  parts.push(current);
  const params: Record<string, string> = {};
  for (const part of parts.slice(1)) {
    const eq = part.indexOf('=');
    if (eq > 0) params[part.slice(0, eq).trim().toUpperCase()] = part.slice(eq + 1).trim().replace(/^"(.*)"$/, '$1');
  }
  return { name: parts[0].trim().toUpperCase(), params, value: line.slice(colon + 1) };
}

/** Unescapes a TEXT value: `\\n`, `\\N`, `\\,`, `\\;`, `\\\\`. */
export function unescapeText(value: string): string {
  return value.replace(/\\([\\;,nN])/g, (_, ch: string) => (ch === 'n' || ch === 'N' ? '\n' : ch));
}

interface When {
  date: string;
  time: string;
  allDay: boolean;
}

const DATE_ONLY = /^(\d{4})(\d{2})(\d{2})$/;
const DATE_TIME = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/;

function parseWhen(line: ContentLine): When | null {
  const value = line.value.trim();
  const d = DATE_ONLY.exec(value);
  if (d || line.params.VALUE?.toUpperCase() === 'DATE') {
    if (!d) return null;
    const date = `${d[1]}-${d[2]}-${d[3]}`;
    return isValidDate(date) ? { date, time: '', allDay: true } : null;
  }
  const m = DATE_TIME.exec(value);
  if (!m) return null;
  const [y, mo, da, h, mi] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5])];
  if (h > 23 || mi > 59) return null;
  if (m[7]) {
    // UTC: show the local wall-clock time on this device.
    const local = new Date(Date.UTC(y, mo - 1, da, h, mi));
    const date = dateString(local);
    return isValidDate(date) ? { date, time: timeString(local), allDay: false } : null;
  }
  // Floating local time, or a TZID time: keep the wall-clock values as written.
  const date = `${m[1]}-${m[2]}-${m[3]}`;
  return isValidDate(date) ? { date, time: `${m[4]}:${m[5]}`, allDay: false } : null;
}

function parseDurationDays(value: string): { days: number; ms: number } | null {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(value.trim());
  if (!m) return null;
  const days = Number(m[2] ?? 0) * 7 + Number(m[3] ?? 0);
  const ms = ((Number(m[4] ?? 0) * 60 + Number(m[5] ?? 0)) * 60 + Number(m[6] ?? 0)) * 1000;
  return { days, ms };
}

function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${String(t.getUTCFullYear()).padStart(4, '0')}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}

function parseRepeat(value: string): Repeat | null {
  const parts: Record<string, string> = {};
  for (const part of value.split(';')) {
    const eq = part.indexOf('=');
    if (eq > 0) parts[part.slice(0, eq).trim().toUpperCase()] = part.slice(eq + 1).trim().toUpperCase();
  }
  const freq = (parts.FREQ ?? '').toLowerCase() as Freq;
  if (!FREQS.includes(freq)) return null;
  const n = Number(parts.INTERVAL ?? '1');
  const interval = Number.isInteger(n) && n >= 1 ? Math.min(MAX_INTERVAL, n) : 1;
  return { freq, interval };
}

interface RawEvent {
  props: ContentLine[];
}

function buildEvent(raw: RawEvent, makeId: () => string, color: string): StallEvent | null {
  const first = (name: string) => raw.props.find((p) => p.name === name);
  if (first('STATUS')?.value.trim().toUpperCase() === 'CANCELLED') return null;
  const startLine = first('DTSTART');
  const start = startLine ? parseWhen(startLine) : null;
  if (!start) return null;
  const title = unescapeText(first('SUMMARY')?.value ?? '').trim() || 'Untitled event';
  let endDate = '';
  let endTime = '';
  const endLine = first('DTEND');
  const end = endLine ? parseWhen(endLine) : null;
  if (start.allDay) {
    // All-day DTEND is the day after the last day.
    if (end) {
      const last = shiftDate(end.date, -1);
      if (last > start.date) endDate = last;
    } else {
      const dur = first('DURATION');
      const parsed = dur ? parseDurationDays(dur.value) : null;
      if (parsed && parsed.days > 1) endDate = shiftDate(start.date, parsed.days - 1);
    }
  } else if (end && !end.allDay) {
    endDate = end.date;
    endTime = end.time;
    if (endDate === start.date && endTime === start.time) endDate = endTime = '';
  } else if (!end) {
    const dur = first('DURATION');
    const parsed = dur ? parseDurationDays(dur.value) : null;
    if (parsed && (parsed.days > 0 || parsed.ms > 0)) {
      const [y, m, d] = start.date.split('-').map(Number);
      const [h, mi] = start.time.split(':').map(Number);
      const t = new Date(y, m - 1, d + parsed.days, h, mi + parsed.ms / 60000);
      endDate = dateString(t);
      endTime = timeString(t);
    }
  }
  const rrule = first('RRULE');
  return sanitizeEvent({
    id: makeId(),
    title,
    date: start.date,
    time: start.allDay ? '' : start.time,
    endDate,
    endTime: start.allDay ? '' : endTime,
    repeat: rrule ? parseRepeat(rrule.value) : null,
    location: unescapeText(first('LOCATION')?.value ?? ''),
    notes: unescapeText(first('DESCRIPTION')?.value ?? ''),
    color,
  });
}

/** True when the text looks like a calendar file. */
export function looksLikeIcs(text: string): boolean {
  return /^\uFEFF?\s*BEGIN:VCALENDAR/i.test(text) || /BEGIN:VEVENT/i.test(text);
}

/**
 * Reads the VEVENTs of an .ics file. Events without a usable start are left out.
 * Returns null when the text isn't a calendar file or has no usable event.
 */
export function parseIcs(text: string, makeId: () => string = () => crypto.randomUUID(), color = '#4f6fd8'): StallEvent[] | null {
  if (!looksLikeIcs(text)) return null;
  const raws: RawEvent[] = [];
  let current: RawEvent | null = null;
  let nested = 0; // VALARM and other sub-components inside a VEVENT
  for (const line of unfoldLines(text)) {
    const upper = line.trim().toUpperCase();
    if (!current) {
      if (upper === 'BEGIN:VEVENT') current = { props: [] };
      continue;
    }
    if (upper === 'END:VEVENT' && nested === 0) {
      raws.push(current);
      current = null;
      continue;
    }
    if (upper.startsWith('BEGIN:')) {
      nested++;
      continue;
    }
    if (upper.startsWith('END:')) {
      if (nested > 0) nested--;
      continue;
    }
    if (nested > 0) continue;
    const parsed = parseLine(line);
    if (parsed) current.props.push(parsed);
  }
  const events = raws.flatMap((raw) => {
    const event = buildEvent(raw, makeId, color);
    return event ? [event] : [];
  });
  return events.length > 0 ? events.slice(0, MAX_EVENTS) : null;
}
