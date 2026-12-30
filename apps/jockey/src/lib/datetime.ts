/** Date & Time: calendar day math and time zones with military date-time groups. Pure TypeScript. */

export interface Ymd {
  y: number;
  m: number;
  d: number;
}

const DAY_MS = 86400000;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const pad = (n: number, w = 2) => String(Math.abs(n)).padStart(w, '0');

/** Reads an <input type="date"> value, YYYY-MM-DD. Null when empty or not a real date. */
export function parseDate(text: string | undefined): Ymd | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((text ?? '').trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (y < 1 || t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
  return { y, m: mo, d };
}

const dayNumber = (a: Ymd) => Math.round(Date.UTC(a.y, a.m - 1, a.d) / DAY_MS);
const fromDayNumber = (n: number): Ymd => {
  const t = new Date(n * DAY_MS);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
};

/** Days from a to b, negative when b is earlier. Calendar days, so daylight saving never changes the count. */
export const daysBetween = (a: Ymd, b: Ymd): number => dayNumber(b) - dayNumber(a);

export const daysApart = (a: Ymd, b: Ymd): number => Math.abs(daysBetween(a, b));

/** Whole weeks and leftover days in a day count. */
export function weeksAndDays(days: number): { weeks: number; days: number } {
  const abs = Math.abs(days);
  return { weeks: Math.floor(abs / 7), days: abs % 7 };
}

export const addDays = (a: Ymd, days: number): Ymd => fromDayNumber(dayNumber(a) + days);

export const flipDays = (text: string): string => (text.startsWith('-') ? text.slice(1) : '-' + text);

export const weekday = (a: Ymd): string => WEEKDAYS[new Date(dayNumber(a) * DAY_MS).getUTCDay()];

/** "Dec 29, 2026" */
export function formatDate(a: Ymd): string {
  const mon = MONTHS[a.m - 1];
  return `${mon[0]}${mon.slice(1).toLowerCase()} ${a.d}, ${a.y}`;
}

export interface ZoneParts extends Ymd {
  hh: number;
  mi: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(zone: string): Intl.DateTimeFormat {
  let f = formatters.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(zone, f);
  }
  return f;
}

export function isTimeZone(zone: string): boolean {
  try {
    formatter(zone);
    return true;
  } catch {
    return false;
  }
}

/** The wall clock in a zone at an instant. */
export function partsInZone(ms: number, zone: string): ZoneParts & { ss: number } {
  const p: Record<string, string> = {};
  for (const part of formatter(zone).formatToParts(new Date(ms))) p[part.type] = part.value;
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day), hh: Number(p.hour) % 24, mi: Number(p.minute), ss: Number(p.second) };
}

/** A zone's offset from UTC at an instant, in minutes (east positive). */
export function zoneOffsetMinutes(ms: number, zone: string): number {
  const p = partsInZone(ms, zone);
  const wall = Date.UTC(p.y, p.m - 1, p.d, p.hh, p.mi, p.ss);
  return Math.round((wall - Math.floor(ms / 1000) * 1000) / 60000);
}

export interface ZonedTime {
  ms: number;
  /** Set when the wall time doesn't exist (clocks jumped forward) or happens twice (clocks went back). */
  note: 'skipped' | 'repeated' | null;
}

/**
 * The instant when a zone's clock shows this date and time. For a skipped time, the instant the clocks jumped to.
 * For a repeated time, the first (earlier, daylight time) occurrence, or the later one when dst is false.
 */
export function zonedTimeToUtc(t: ZoneParts, zone: string, dst = true): ZonedTime {
  const wall = Date.UTC(t.y, t.m - 1, t.d, t.hh, t.mi);
  const day = 36 * 3600000;
  const before = zoneOffsetMinutes(wall - day, zone);
  const after = zoneOffsetMinutes(wall + day, zone);
  const candidates = [...new Set([before, after])].map((off) => wall - off * 60000);
  const valid = candidates.filter((ms) => {
    const p = partsInZone(ms, zone);
    return p.y === t.y && p.m === t.m && p.d === t.d && p.hh === t.hh && p.mi === t.mi;
  });
  if (valid.length === 1) return { ms: valid[0], note: null };
  if (valid.length > 1) return { ms: dst ? Math.min(...valid) : Math.max(...valid), note: 'repeated' };
  // Skipped: use the offset from before the change, which lands after the gap.
  return { ms: wall - before * 60000, note: 'skipped' };
}

/** Reads an <input type="datetime-local"> value, YYYY-MM-DDTHH:MM. */
export function parseDateTime(text: string | undefined): ZoneParts | null {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec((text ?? '').trim());
  if (!m) return null;
  const date = parseDate(m[1]);
  const hh = Number(m[2]);
  const mi = Number(m[3]);
  if (!date || hh > 23 || mi > 59) return null;
  return { ...date, hh, mi };
}

/** "1530Z" style offset label, e.g. "UTC−05:00". */
export function offsetLabel(ms: number, zone: string): string {
  const off = zoneOffsetMinutes(ms, zone);
  const sign = off < 0 ? '−' : '+';
  return `UTC${sign}${pad(Math.trunc(Math.abs(off) / 60))}:${pad(Math.abs(off) % 60)}`;
}

/** "2026-12-29 15:30" in a zone. */
export function formatInZone(ms: number, zone: string): string {
  const p = partsInZone(ms, zone);
  return `${p.y}-${pad(p.m)}-${pad(p.d)} ${pad(p.hh)}:${pad(p.mi)}`;
}

/** Military date-time group in UTC: DDHHMMZ MON YY, e.g. 291530Z DEC 26. */
export function dateTimeGroup(ms: number): string {
  const p = partsInZone(ms, 'UTC');
  return `${pad(p.d)}${pad(p.hh)}${pad(p.mi)}Z ${MONTHS[p.m - 1]} ${pad(p.y % 100)}`;
}

export const deviceZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

/** Every time zone the browser knows, UTC first. */
export function allTimeZones(): string[] {
  const list = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  return ['UTC', ...list.filter((z) => z !== 'UTC')];
}
