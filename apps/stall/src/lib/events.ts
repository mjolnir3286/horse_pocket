/**
 * Stall's pure rules: events, repeats and the next occurrence, the Upcoming and History lists,
 * ranges, search, colors and title suggestions. No React or `@hp/shared` imports, so `node --test` can run it.
 * Dates and times are local wall-clock values ("YYYY-MM-DD" and "HH:MM"). An empty `time` means all-day.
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
  /** "HH:MM", or "" for an all-day event. */
  time: string;
  /** Optional end date (inclusive for all-day events), or "". */
  endDate: string;
  /** Optional end time, or "". Only used with a start time. */
  endTime: string;
  repeat: Repeat | null;
  location: string;
  notes: string;
  /** `#rrggbb`. */
  color: string;
}

export const TITLE_MAX = 200;
export const LOCATION_MAX = 300;
export const NOTES_MAX = 2000;
export const MAX_INTERVAL = 999;

/**
 * The Every field of the event form keeps what the user typed as text, so it can be cleared while editing.
 * It shows an empty field (placeholder 1) for a new event or an interval of 1, and the interval otherwise.
 */
export function intervalFieldText(interval: number): string {
  return interval > 1 ? String(interval) : '';
}

/** Typing in the Every field: digits only, at most MAX_INTERVAL. An empty field stays empty. */
export function typedInterval(text: string): string {
  const digits = text.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (digits === '') return '';
  return Number(digits) > MAX_INTERVAL ? String(MAX_INTERVAL) : digits;
}

/** The interval saved from the Every field: 1 when left empty, otherwise the number within 1 to MAX_INTERVAL. */
export function intervalFromField(text: string): number {
  const n = Math.round(Number(text));
  if (text.trim() === '' || !Number.isFinite(n)) return 1;
  return Math.min(MAX_INTERVAL, Math.max(1, n));
}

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

function dateParts(date: string): Parts {
  const dm = DATE_RE.exec(date)!;
  return { y: Number(dm[1]), m: Number(dm[2]), d: Number(dm[3]), h: 0, min: 0 };
}

export function isAllDay(event: Pick<StallEvent, 'time'>): boolean {
  return event.time === '';
}

/** Start of an event or occurrence; all-day events start at midnight. */
export function partsOf(event: Pick<StallEvent, 'date' | 'time'>): Parts {
  const p = dateParts(event.date);
  const tm = TIME_RE.exec(event.time);
  return tm ? { ...p, h: Number(tm[1]), min: Number(tm[2]) } : p;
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

export function addDays(p: Parts, days: number): Parts {
  const d = new Date(Date.UTC(p.y, p.m - 1, p.d + days));
  return { ...p, y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}

function addHours(p: Parts, hours: number): Parts {
  const total = p.h + hours;
  return { ...addDays(p, Math.floor(total / 24)), h: ((total % 24) + 24) % 24 };
}

/** Whole days from one date to another. */
export function daysBetween(from: string, to: string): number {
  const a = dateParts(from);
  const b = dateParts(to);
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86_400_000);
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

export function hasEnd(event: StallEvent): boolean {
  return event.endDate !== '' || (!isAllDay(event) && event.endTime !== '');
}

/**
 * The end of an event, for an occurrence starting at `start` (the same span on every repeat):
 * - timed with an end: the end date-time (end date defaults to the start date);
 * - timed without an end: null (a moment);
 * - all-day: midnight after the last day (exclusive), so one day when there is no end.
 */
export function occurrenceEnd(event: StallEvent, start: Parts): Parts | null {
  const shift = daysBetween(event.date, dateOf(start));
  if (isAllDay(event)) {
    const last = event.endDate || event.date;
    return addDays(dateParts(last), shift + 1);
  }
  if (!hasEnd(event)) return null;
  const endDay = addDays(dateParts(event.endDate || event.date), shift);
  const tm = TIME_RE.exec(event.endTime || event.time)!;
  return { ...endDay, h: Number(tm[1]), min: Number(tm[2]) };
}

export function dateOf(p: Parts): string {
  return `${pad(p.y, 4)}-${pad(p.m, 2)}-${pad(p.d, 2)}`;
}

/** When an occurrence stops being upcoming: its end, or its start when it has no end. All-day events last through their last day. */
function occurrenceOver(event: StallEvent, start: Parts): number {
  const end = occurrenceEnd(event, start);
  return end ? toMs(end) : toMs(start);
}

/** Days an event spans past its start date, so a repeat search can look back far enough for an occurrence still under way. */
function spanDays(event: StallEvent): number {
  if (isAllDay(event)) return event.endDate ? Math.max(0, daysBetween(event.date, event.endDate)) : 0;
  if (!hasEnd(event)) return 0;
  return Math.max(0, daysBetween(event.date, event.endDate || event.date)) + 1;
}

/** All-day events are over at midnight after their last day; others at or after their end (or start, with no end). */
function stillUpcoming(event: StallEvent, occ: Parts, nowMs: number): boolean {
  const over = occurrenceOver(event, occ);
  return isAllDay(event) ? over > nowMs : over >= nowMs;
}

/**
 * The next occurrence that hasn't ended by `now` (or, with no end, starts at or after `now`),
 * or null when the event is over (a one-off in the past). A repeating event never ends.
 */
export function nextOccurrence(event: StallEvent, now: Date): Parts | null {
  const start = partsOf(event);
  const nowMs = now.getTime();
  if (!event.repeat) return stillUpcoming(event, start, nowMs) ? start : null;
  // Start the search near now, then walk forward past skipped dates.
  let k = 0;
  if (toMs(start) < nowMs) {
    const elapsedDays = (nowMs - toMs(start)) / 86_400_000 - spanDays(event);
    const perStep: Record<Freq, number> = { hourly: 1 / 24, daily: 1, weekly: 7, monthly: 28, yearly: 365 };
    k = Math.max(0, Math.floor(elapsedDays / (perStep[event.repeat.freq] * event.repeat.interval)) - 1);
  }
  for (let guard = 0; guard < 100_000; guard++, k++) {
    const occ = occurrenceAt(start, event.repeat, k);
    if (occ && stillUpcoming(event, occ, nowMs)) return occ;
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

/** Start used for ordering: an all-day event on a day sorts before timed events that day. */
const orderMs = (item: Listed) => toMs(item.when);

/**
 * Upcoming: each event's next occurrence (or the one happening now), in date order, within the range
 * and matching the search. An event already under way counts as in range.
 */
export function upcomingList(events: readonly StallEvent[], now: Date, range: Range, query: string): Listed[] {
  const end = rangeEnd(range, now);
  return events
    .flatMap((event) => {
      const when = nextOccurrence(event, now);
      return when && toMs(when) <= end && matchesSearch(event, query) ? [{ event, when }] : [];
    })
    .sort((a, b) => orderMs(a) - orderMs(b) || a.event.title.localeCompare(b.event.title));
}

/** When a one-off event is over. */
export function eventOver(event: StallEvent): number {
  return occurrenceOver(event, partsOf(event));
}

/** History: one-off events that have passed (after their end, or their day for all-day), newest first. Repeating events always have a next date, so they stay in Upcoming. */
export function historyList(events: readonly StallEvent[], now: Date, query: string): Listed[] {
  return events
    .flatMap((event) => {
      if (event.repeat) return [];
      const when = partsOf(event);
      const over = !stillUpcoming(event, when, now.getTime());
      return over && matchesSearch(event, query) ? [{ event, when }] : [];
    })
    .sort((a, b) => toMs(b.when) - toMs(a.when) || a.event.title.localeCompare(b.event.title));
}

/** Due soon: the occurrence starts within 24 hours, or is happening now. Fixed when the app opens. */
export const DUE_SOON_MS = 24 * 3_600_000;
export function isDueSoon(item: Listed, openedAt: Date): boolean {
  const ms = toMs(item.when);
  const open = openedAt.getTime();
  if (ms - open > DUE_SOON_MS) return false;
  return stillUpcoming(item.event, item.when, open);
}

/** Event colors. Readable as a stripe in light and dark mode. */
export const COLORS: readonly string[] = ['#4f6fd8', '#2f9e8f', '#d0872b', '#c2506b', '#7d5fc4', '#4d9a3f', '#c25a3a', '#3b86b8'];

/** Picks the automatic color for a new event: the least-used color, first in palette order on a tie. */
export function autoColor(events: readonly Pick<StallEvent, 'color'>[]): string {
  const counts = COLORS.map((c) => events.filter((e) => e.color === c).length);
  return COLORS[counts.indexOf(Math.min(...counts))];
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

function formatDay(p: Parts, withWeekday = true): string {
  const d = new Date(p.y, p.m - 1, p.d);
  return d.toLocaleDateString(undefined, { ...(withWeekday ? { weekday: 'short' } : {}), month: 'short', day: 'numeric', ...(p.y !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
}

function formatTime(p: Parts): string {
  return new Date(p.y, p.m - 1, p.d, p.h, p.min).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function formatWhen(p: Parts): string {
  return `${formatDay(p)}, ${formatTime(p)}`;
}

/** The list label for an occurrence: a date range for multi-day events, "All day" when there is no time. */
export function formatListed(item: Listed): string {
  const { event, when } = item;
  const end = occurrenceEnd(event, when);
  if (isAllDay(event)) {
    const last = end ? addDays(end, -1) : when;
    const range = daysBetween(dateOf(when), dateOf(last)) > 0;
    return range ? `${formatDay(when)} – ${formatDay(last)} · All day` : `${formatDay(when)} · All day`;
  }
  if (!end) return formatWhen(when);
  if (dateOf(end) === dateOf(when)) return `${formatWhen(when)} – ${formatTime(end)}`;
  return `${formatWhen(when)} – ${formatDay(end)}, ${formatTime(end)}`;
}

/** End is before start? Used by the form. */
export function endBeforeStart(event: Pick<StallEvent, 'date' | 'time' | 'endDate' | 'endTime'>): boolean {
  const e = { ...event, id: '', title: '', repeat: null, location: '', notes: '', color: '' } as StallEvent;
  if (!hasEnd(e)) return false;
  const start = partsOf(e);
  const end = occurrenceEnd(e, start);
  if (!end) return false;
  if (isAllDay(e)) return toMs(end) <= toMs(start);
  return toMs(end) < toMs(start);
}

export const SUGGESTION_MAX = 5;

/**
 * Title suggestions from earlier events: titles containing `query` (not equal to it), deduped ignoring case,
 * most recent first (later in the list wins), at most SUGGESTION_MAX.
 */
export function titleSuggestions(events: readonly StallEvent[], query: string): StallEvent[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const seen = new Set<string>();
  const out: StallEvent[] = [];
  for (let i = events.length - 1; i >= 0 && out.length < SUGGESTION_MAX; i--) {
    const event = events[i];
    const title = event.title.trim().toLowerCase();
    if (seen.has(title)) continue;
    seen.add(title);
    if (title !== q && title.includes(q)) out.push(event);
  }
  return out;
}
