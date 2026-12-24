/**
 * Sharing Stall events as Stall JSON, reading shared Stall JSON, backups and .ics files,
 * and merging imported events into the saved ones without replacing anything.
 * Pure TypeScript, so `node --test` can run it.
 */
import { sanitizeData, type AppData } from './data.ts';
import { MAX_EVENTS, autoColor, type StallEvent } from './events.ts';
import { IMPORT_UNREADABLE, looksLikeIcs, parseIcs } from './icsImport.ts';

const norm = (s: string) => s.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();

/** Normalized content fingerprint: two events with the same details are the same event, whatever their id or color. */
export function eventFingerprint(e: StallEvent): string {
  const repeat = e.repeat ? `${e.repeat.freq}:${e.repeat.interval}` : '';
  return JSON.stringify([norm(e.title), e.date, e.time, e.endDate, e.endTime, repeat, norm(e.location), norm(e.notes)]);
}

export interface MergeResult {
  events: StallEvent[];
  added: number;
  duplicates: number;
  /** Left out because the event limit was reached. */
  skipped: number;
}

/**
 * Adds imported events after the existing ones. An event is a duplicate when an existing (or earlier
 * imported) event has the same id or the same details. Existing events are never changed or removed.
 * Imported events get a color picked like a new event's.
 */
export function mergeEvents(existing: readonly StallEvent[], incoming: readonly StallEvent[]): MergeResult {
  const events = [...existing];
  const ids = new Set(existing.map((e) => e.id));
  const prints = new Set(existing.map(eventFingerprint));
  let added = 0;
  let duplicates = 0;
  let skipped = 0;
  for (const event of incoming) {
    const print = eventFingerprint(event);
    if (ids.has(event.id) || prints.has(print)) {
      duplicates++;
      continue;
    }
    if (events.length >= MAX_EVENTS) {
      skipped++;
      continue;
    }
    const next = { ...event, color: autoColor(events) };
    events.push(next);
    ids.add(next.id);
    prints.add(print);
    added++;
  }
  return { events, added, duplicates, skipped };
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Short import feedback, like "Added 3 events (2 already in Stall)." */
export function importMessage(result: Pick<MergeResult, 'added' | 'duplicates' | 'skipped'>): string {
  const notes: string[] = [];
  if (result.duplicates > 0) notes.push(`${result.duplicates} already in Stall`);
  if (result.skipped > 0) notes.push(`${result.skipped} skipped`);
  const note = notes.length > 0 ? ` (${notes.join(', ')})` : '';
  if (result.added === 0) return result.duplicates > 0 && result.skipped === 0 ? `Every event in that file is already in Stall.` : `No events added${note}.`;
  return `Added ${count(result.added, 'event', 'events')}${note}.`;
}

function localDayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function slug(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .slice(0, 40)
    .replace(/^-+|-+$/g, '');
}

/** Shared events file name: `hp-stall-event-<title>-YYYY-MM-DD.json`, or `hp-stall-events-YYYY-MM-DD.json` for several. */
export function shareFilename(events: readonly StallEvent[], now: Date = new Date()): string {
  if (events.length === 1) return `hp-stall-event-${slug(events[0].title) || 'event'}-${localDayKey(now)}.json`;
  return `hp-stall-events-${localDayKey(now)}.json`;
}

/** The shared file: plain Stall JSON, `{ events: [...] }`, which Import adds to the saved events. */
export function shareFileText(events: readonly StallEvent[]): string {
  return JSON.stringify({ events }, null, 2);
}

export type ImportParse = { ok: true; kind: 'events' | 'backup'; events: StallEvent[] } | { ok: false; error: string };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Reads an imported file. Calendar files and shared Stall JSON (`{ events }`) are events to add.
 * A Stall backup is a backup, which the menu restores as before. Null for anything else the menu handles.
 */
export function parseImportText(text: string, makeId?: () => string): ImportParse | null {
  if (looksLikeIcs(text)) {
    const events = parseIcs(text, makeId);
    return events ? { ok: true, kind: 'events', events } : { ok: false, error: IMPORT_UNREADABLE };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
  if (!isObject(parsed) || parsed.format !== undefined) {
    // Backups (and encrypted backups) keep the menu's own handling.
    return null;
  }
  if (!Array.isArray(parsed.events)) return null;
  const data = sanitizeData(parsed);
  if (!data || (data.events.length === 0 && parsed.events.length > 0)) return { ok: false, error: IMPORT_UNREADABLE };
  return { ok: true, kind: 'events', events: data.events };
}

export function applyMerge(data: AppData, incoming: readonly StallEvent[]): { data: AppData; result: MergeResult } {
  const result = mergeEvents(data.events, incoming);
  return { data: { ...data, events: result.events }, result };
}
