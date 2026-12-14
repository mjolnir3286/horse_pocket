/**
 * Stall's saved data: events, with a sanitizer for storage and imports.
 * Pure TypeScript with no React or `@hp/shared` imports, so `node --test` can run it.
 */
import {
  FREQS,
  LOCATION_MAX,
  MAX_EVENTS,
  MAX_INTERVAL,
  NOTES_MAX,
  TITLE_MAX,
  isValidDate,
  endBeforeStart,
  isValidTime,
  type Freq,
  type Repeat,
  type StallEvent,
} from './events.ts';

/** The data lives in the `stall_data` IndexedDB database, in this object store. Reset app data deletes the database. */
export const DATA_STORE = 'data';

export const DATA_VERSION = 1;

export interface AppData {
  events: StallEvent[];
}

/**
 * Occurrences already alerted, so the same occurrence isn't alerted twice. Kept in its own store,
 * out of backups. Reset app data deletes the database.
 */
export const ALERTS_STORE = 'alerts';

export const EMPTY_DATA: AppData = { events: [] };

const COLOR_RE = /^#[0-9a-f]{6}$/;
const ID_RE = /^[A-Za-z0-9-]{1,64}$/;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

function cleanRepeat(v: unknown): Repeat | null {
  if (!isObject(v) || !FREQS.includes(v.freq as Freq)) return null;
  const interval = typeof v.interval === 'number' && Number.isInteger(v.interval) ? v.interval : 1;
  return { freq: v.freq as Freq, interval: Math.min(MAX_INTERVAL, Math.max(1, interval)) };
}

/** Rebuilds one event from known fields, or null when it can't be used. */
export function sanitizeEvent(raw: unknown): StallEvent | null {
  if (!isObject(raw)) return null;
  const { id, date, time } = raw;
  if (typeof id !== 'string' || !ID_RE.test(id)) return null;
  // An empty (or missing) time means all-day.
  const startTime = time === undefined || time === null ? '' : time;
  if (typeof date !== 'string' || !isValidDate(date) || typeof startTime !== 'string' || (startTime !== '' && !isValidTime(startTime))) return null;
  const title = text(raw.title, TITLE_MAX).trim();
  if (!title) return null;
  const color = typeof raw.color === 'string' && COLOR_RE.test(raw.color.toLowerCase()) ? raw.color.toLowerCase() : '#4f6fd8';
  // Optional end. Missing or unusable ends, and ends before the start, are dropped.
  let endDate = typeof raw.endDate === 'string' && isValidDate(raw.endDate) ? raw.endDate : '';
  let endTime = startTime !== '' && typeof raw.endTime === 'string' && isValidTime(raw.endTime) ? raw.endTime : '';
  if (endBeforeStart({ date, time: startTime, endDate, endTime })) endDate = endTime = '';
  return {
    id,
    title,
    date,
    time: startTime,
    endDate,
    endTime,
    repeat: cleanRepeat(raw.repeat),
    location: text(raw.location, LOCATION_MAX).trim(),
    notes: text(raw.notes, NOTES_MAX),
    color,
  };
}

/**
 * Rebuilds data from known fields only, from anything untrusted (storage or an imported backup).
 * Never copy unknown fields across. Returns null if the input isn't usable.
 */
export function sanitizeData(raw: unknown): AppData | null {
  if (!isObject(raw)) return null;
  if (!Array.isArray(raw.events)) return null;
  const seen = new Set<string>();
  const events: StallEvent[] = [];
  for (const item of raw.events.slice(0, MAX_EVENTS)) {
    const event = sanitizeEvent(item);
    if (event && !seen.has(event.id)) {
      seen.add(event.id);
      events.push(event);
    }
  }
  // Older backups may carry reminder fields or settings; they are ignored.
  return { events };
}

export function newId(): string {
  return crypto.randomUUID();
}

export interface AlertedOccurrence {
  /** `<event id>@<occurrence start ms>` */
  key: string;
  /** Occurrence start, ms. */
  at: number;
}

const ALERT_KEY_RE = /^[A-Za-z0-9-]{1,64}@\d{1,16}$/;

/** Rebuilds the alerted list from storage, dropping anything malformed. */
export function sanitizeAlerted(raw: unknown): AlertedOccurrence[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) =>
    isObject(item) && typeof item.key === 'string' && ALERT_KEY_RE.test(item.key) && typeof item.at === 'number' && Number.isFinite(item.at)
      ? [{ key: item.key, at: item.at }]
      : [],
  );
}
