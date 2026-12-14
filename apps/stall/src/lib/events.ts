/**
 * Stall's pure rules: events, repeats and the next occurrence, the Upcoming and History lists,
 * ranges, search, colors and reminders. No React or `@hp/shared` imports, so `node --test` can run it.
 * Dates and times are local wall-clock values ("YYYY-MM-DD" and "HH:MM").
 */

export type Freq = 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export const FREQS: readonly Freq[] = ['hourly', 'daily', 'weekly', 'monthly', 'yearly'];

export interface Repeat {
  freq: Freq;
  /** Every N of the unit. 1 to MAX_INTERVAL. */
  interval: number;
}

export interface StallEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  repeat: Repeat | null;
  location: string;
  notes: string;
  /** `#rrggbb`. */
  color: string;
  /** Minutes before the event for the calendar reminder, or null for no reminder. */
  reminder: number | null;
}

export const TITLE_MAX = 200;
export const LOCATION_MAX = 300;
export const NOTES_MAX = 2000;
export const MAX_INTERVAL = 999;
export const MAX_EVENTS = 5000;

export interface Parts {
  y: number;
  m: number; // 1-12
  d: number;
  h: number;
  min: number;
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})$/;

export function isValidDate(date: string): boolean {
  const match = DATE_RE.exec(date);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  return y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

export function isValidTime(time: string): boolean {
  const match = TIME_RE.exec(time);
  return !!match && Number(match[1]) <= 23 && Number(match[2]) <= 59;
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function partsOf(event: Pick<StallEvent, 'date' | 'time'>): Parts {
  const dm = DATE_RE.exec(event.date)!;
  const tm = TIME_RE.exec(event.time)!;
  return { y: Number(dm[1]), m: Number(dm[2]), d: Number(dm[3]), h: Number(tm[1]), min: Number(tm[2]) };
}

/** Local time in ms. */
export function toMs(p: Parts): number {
  return new Date(p.y, p.m - 1, p.d, p.h, p.min).getTime();
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

export function dateString(d: Date): string {
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function timeString(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function addDays(p: Parts, days: number): Parts {
  const d = new Date(Date.UTC(p.y, p.m - 1, p.d + days));
  return { ...p, y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}

function addHours(p: Parts, hours: number): Parts {
  const total = p.h + hours;
  return { ...addDays(p, Math.floor(total / 24)), h: ((total % 24) + 24) % 24 };
}

/** Adds months, keeping the day. Returns null when that day doesn't exist (Jan 31 + 1 month), like an RRULE without BYMONTHDAY. */
function addMonths(p: Parts, months: number): Parts | null {
  const index = p.y * 12 + (p.m - 1) + months;
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  if (p.d > daysInMonth(y, m)) return null;
  return { ...p, y, m };
}

/** The k-th occurrence (k = 0 is the start), or null when it is skipped. */
export function occurrenceAt(start: Parts, repeat: Repeat | null, k: number): Parts | null {
  if (!repeat || k === 0) return start;
  const n = k * repeat.interval;
  switch (repeat.freq) {
    case 'hourly':
      return addHours(start, n);
    case 'daily':
      return addDays(start, n);
    case 'weekly':
      return addDays(start, 7 * n);
    case 'monthly':
      return addMonths(start, n);
    case 'yearly':
      return addMonths(start, 12 * n);
  }
}

/**
 * The next occurrence at or after `now`, or null when the event is over (a one-off in the past).
 * A repeating event never ends.
 */
export function nextOccurrence(event: StallEvent, now: Date): Parts | null {
  const start = partsOf(event);
  const nowMs = now.getTime();
  if (!event.repeat) return toMs(start) >= nowMs ? start : null;
  // Start the search near now, then walk forward past skipped dates.
  let k = 0;
  if (toMs(start) < nowMs) {
    const elapsedDays = (nowMs - toMs(start)) / 86_400_000;
    const perStep: Record<Freq, number> = { hourly: 1 / 24, daily: 1, weekly: 7, monthly: 28, yearly: 365 };
    k = Math.max(0, Math.floor(elapsedDays / (perStep[event.repeat.freq] * event.repeat.interval)) - 1);
  }
  for (let guard = 0; guard < 100_000; guard++, k++) {
    const occ = occurrenceAt(start, event.repeat, k);
    if (occ && toMs(occ) >= nowMs) return occ;
  }
  return null;
}

export type Range = 'day' | 'week' | 'month' | 'all';
export const RANGES: readonly { key: Range; label: string }[] = [
  { key: 'day', label: 'Next day' },
  { key: 'week', label: 'Next 7 days' },
  { key: 'month', label: 'Next month' },
  { key: 'all', label: 'All' },
];

/** End of a range, measured from `now`. */
export function rangeEnd(range: Range, now: Date): number {
  const d = new Date(now.getTime());
  if (range === 'day') d.setDate(d.getDate() + 1);
  else if (range === 'week') d.setDate(d.getDate() + 7);
  else if (range === 'month') {
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + 1);
    d.setDate(Math.min(day, daysInMonth(d.getFullYear(), d.getMonth() + 1)));
  } else return Infinity;
  return d.getTime();
}

export interface Listed {
  event: StallEvent;
  when: Parts;
}

export function matchesSearch(event: StallEvent, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [event.title, event.location, event.notes].some((text) => text.toLowerCase().includes(q));
}

/** Upcoming: each event's next occurrence, in date order, within the range and matching the search. */
export function upcomingList(events: readonly StallEvent[], now: Date, range: Range, query: string): Listed[] {
  const end = rangeEnd(range, now);
  return events
    .flatMap((event) => {
      const when = nextOccurrence(event, now);
      return when && toMs(when) <= end && matchesSearch(event, query) ? [{ event, when }] : [];
    })
    .sort((a, b) => toMs(a.when) - toMs(b.when) || a.event.title.localeCompare(b.event.title));
}

/** History: one-off events that have passed, newest first. Repeating events always have a next date, so they stay in Upcoming. */
export function historyList(events: readonly StallEvent[], now: Date, query: string): Listed[] {
  return events
    .flatMap((event) => {
      if (event.repeat) return [];
      const when = partsOf(event);
      return toMs(when) < now.getTime() && matchesSearch(event, query) ? [{ event, when }] : [];
    })
    .sort((a, b) => toMs(b.when) - toMs(a.when) || a.event.title.localeCompare(b.event.title));
}

/** Due soon: the next occurrence is within 24 hours. Fixed when the app opens. */
export const DUE_SOON_MS = 24 * 3_600_000;
export function isDueSoon(when: Parts, openedAt: Date): boolean {
  const ms = toMs(when);
  return ms >= openedAt.getTime() && ms - openedAt.getTime() <= DUE_SOON_MS;
}

/** Event colors. Readable as a stripe in light and dark mode. */
export const COLORS: readonly string[] = ['#4f6fd8', '#2f9e8f', '#d0872b', '#c2506b', '#7d5fc4', '#4d9a3f', '#c25a3a', '#3b86b8'];

/** Picks the automatic color for a new event: the least-used color, first in palette order on a tie. */
export function autoColor(events: readonly Pick<StallEvent, 'color'>[]): string {
  const counts = COLORS.map((c) => events.filter((e) => e.color === c).length);
  return COLORS[counts.indexOf(Math.min(...counts))];
}

export const REMINDERS: readonly { value: number | null; label: string }[] = [
  { value: null, label: 'No reminder' },
  { value: 0, label: 'At the time of the event' },
  { value: 10, label: '10 minutes before' },
  { value: 30, label: '30 minutes before' },
  { value: 60, label: '1 hour before' },
  { value: 120, label: '2 hours before' },
  { value: 1440, label: '1 day before' },
  { value: 2880, label: '2 days before' },
  { value: 10080, label: '1 week before' },
];

export function isReminder(value: unknown): value is number | null {
  return value === null || REMINDERS.some((r) => r.value === value);
}

export function reminderLabel(value: number | null): string {
  return REMINDERS.find((r) => r.value === value)?.label ?? 'No reminder';
}

const FREQ_WORDS: Record<Freq, [string, string]> = {
  hourly: ['hour', 'hours'],
  daily: ['day', 'days'],
  weekly: ['week', 'weeks'],
  monthly: ['month', 'months'],
  yearly: ['year', 'years'],
};

export function repeatLabel(repeat: Repeat | null): string {
  if (!repeat) return '';
  const [one, many] = FREQ_WORDS[repeat.freq];
  if (repeat.interval === 1) return { hourly: 'Hourly', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' }[repeat.freq];
  return `Every ${repeat.interval} ${many ?? one}`;
}

export function formatWhen(p: Parts): string {
  const d = new Date(p.y, p.m - 1, p.d, p.h, p.min);
  const date = d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', ...(p.y !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
  return `${date}, ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
}
