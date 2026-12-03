/**
 * The Journal tab's period views (Day, Week, Month), the colors, and the At a glance summary.
 * Pure TypeScript so `node --test` can run it.
 */
import { dayKey, parseDayKey, shiftDay, startOfWeek, weekDays } from './dates.ts';
import { medKey, type JournalEntry, type JournalKind } from './journal.ts';

export type JournalPeriod = 'day' | 'week' | 'month';

export const JOURNAL_PERIODS: { key: JournalPeriod; label: string }[] = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
];

/** How many colors the medication palette has. The colors themselves are CSS (`.jr-med-0` to `.jr-med-7`). */
export const MED_PALETTE_SIZE = 8;

/**
 * A medication's color slot, from a hash of its lowercased, trimmed name. Nothing is stored, so
 * the same name always gets the same color. Two names can share a slot; names are always shown.
 */
export function medColorIndex(name: string): number {
  let h = 0x811c9dc5;
  for (const ch of medKey(name)) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) % MED_PALETTE_SIZE;
}

/** The CSS class for an entry's dot or swatch. Thoughts and notes have their own colors, outside the palette. */
export function colorClass(entry: Pick<JournalEntry, 'kind' | 'title'>): string {
  if (entry.kind === 'medication') return `jr-med-${medColorIndex(entry.title)}`;
  return entry.kind === 'thoughts' ? 'jr-thoughts' : 'jr-note';
}

const daysInMonth = (key: string): number => {
  const d = parseDayKey(key);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
};

export const firstOfMonth = (key: string): string => `${key.slice(0, 7)}-01`;

/** Move the shown period back or forward. Month steps keep the day where they can. */
export function stepAnchor(period: JournalPeriod, anchor: string, delta: number): string {
  if (period === 'day') return shiftDay(anchor, delta);
  if (period === 'week') return shiftDay(anchor, delta * 7);
  const d = parseDayKey(anchor);
  const target = new Date(d.getFullYear(), d.getMonth() + delta, 1);
  const day = Math.min(d.getDate(), daysInMonth(dayKey(target)));
  return dayKey(new Date(target.getFullYear(), target.getMonth(), day));
}

/** Every day the period covers. */
export function periodDays(period: JournalPeriod, anchor: string): string[] {
  if (period === 'day') return [anchor];
  if (period === 'week') return weekDays(startOfWeek(anchor));
  const first = firstOfMonth(anchor);
  return Array.from({ length: daysInMonth(first) }, (_, i) => shiftDay(first, i));
}

/** The month as rows of seven (Sunday first). Days outside the month are `null`, so the grid stays square. */
export function monthGrid(anchor: string): (string | null)[][] {
  const days = periodDays('month', anchor);
  const lead = parseDayKey(days[0]).getDay();
  const cells: (string | null)[] = [...Array<null>(lead).fill(null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

/** Entries on the given days whose type is switched on, oldest first. */
export function entriesForDays(
  index: Map<string, JournalEntry[]>,
  days: readonly string[],
  filter: readonly JournalKind[]
): JournalEntry[] {
  const out: JournalEntry[] = [];
  for (const day of days) {
    for (const entry of index.get(day) ?? []) if (filter.includes(entry.kind)) out.push(entry);
  }
  return out;
}

/** Turn one type on or off. The last one on stays on, so the tab never goes blank. */
export function toggleKind(filter: readonly JournalKind[], kind: JournalKind): JournalKind[] {
  if (!filter.includes(kind)) return [...filter, kind];
  return filter.length > 1 ? filter.filter((k) => k !== kind) : [...filter];
}

export interface MedicationRow {
  /** Lowercased, trimmed name. */
  key: string;
  /** The name as written on the latest entry. */
  name: string;
  /** Times logged in the period. */
  count: number;
  /** The latest entry for this medication, in any period. */
  last: JournalEntry;
}

export interface Glance {
  medications: MedicationRow[];
  thoughts: number;
  notes: number;
}

/**
 * The At a glance numbers: one row per medication logged in the period (most often first), and a
 * count each for thoughts and notes. `last` comes from every entry, so it can be before the period.
 */
export function glance(periodEntries: readonly JournalEntry[], allEntries: readonly JournalEntry[]): Glance {
  const counts = new Map<string, number>();
  let thoughts = 0;
  let notes = 0;
  for (const e of periodEntries) {
    if (e.kind === 'thoughts') thoughts += 1;
    else if (e.kind === 'note') notes += 1;
    else counts.set(medKey(e.title), (counts.get(medKey(e.title)) ?? 0) + 1);
  }
  const latest = new Map<string, JournalEntry>();
  for (const e of allEntries) {
    if (e.kind !== 'medication') continue;
    const k = medKey(e.title);
    if (!counts.has(k)) continue;
    const prev = latest.get(k);
    if (!prev || e.at > prev.at) latest.set(k, e);
  }
  const medications = [...counts.entries()]
    .map(([key, count]) => ({ key, name: latest.get(key)!.title, count, last: latest.get(key)! }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return { medications, thoughts, notes };
}

/** A short spoken summary of one day for a calendar cell, such as "2 medication, 1 note". */
export function daySummaryText(entries: readonly JournalEntry[]): string {
  const n = (kind: JournalKind) => entries.filter((e) => e.kind === kind).length;
  const parts: string[] = [];
  if (n('medication')) parts.push(`${n('medication')} medication`);
  if (n('thoughts')) parts.push(`${n('thoughts')} ${n('thoughts') === 1 ? 'thought' : 'thoughts'}`);
  if (n('note')) parts.push(`${n('note')} ${n('note') === 1 ? 'note' : 'notes'}`);
  return parts.join(', ');
}
