/**
 * History's period views (Day, Week, Month), calendar dots, and At a glance.
 * Pure TypeScript so `node --test` can run it.
 */
import { dayKey, parseDayKey, shiftDay, startOfWeek, weekDays } from './dates.ts';
import { medKey, type JournalEntry, type JournalType, type TitleColor } from './journal.ts';
import type { LogEntry } from './storage.ts';

export type JournalPeriod = 'day' | 'week' | 'month';

export const JOURNAL_PERIODS: { key: JournalPeriod; label: string }[] = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
];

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
  filter: readonly string[]
): JournalEntry[] {
  const out: JournalEntry[] = [];
  for (const day of days) {
    for (const entry of index.get(day) ?? []) if (filter.includes(entry.typeId)) out.push(entry);
  }
  return out;
}

/** Turn one type on or off. The last one on stays on, so the tab never goes blank. */
export function toggleKind(filter: readonly string[], typeId: string): string[] {
  if (!filter.includes(typeId)) return [...filter, typeId];
  return filter.length > 1 ? filter.filter((k) => k !== typeId) : [...filter];
}

export interface GlanceRow {
  key: string;
  name: string;
  count: number;
  lastAt: string;
  hue: number | null;
}

/**
 * At a glance is only for tracked types: one row per title, last logged and count in the period.
 * Untracked types do not appear.
 */
export function glance(
  periodEntries: readonly JournalEntry[],
  allEntries: readonly JournalEntry[],
  types: readonly JournalType[],
  titleColors: readonly TitleColor[]
): GlanceRow[] {
  const tracked = new Set(types.filter((t) => t.trackByTitle).map((t) => t.id));
  const counts = new Map<string, { typeId: string; key: string; count: number }>();
  for (const e of periodEntries) {
    if (!tracked.has(e.typeId)) continue;
    const key = medKey(e.title);
    if (!key) continue;
    const id = `${e.typeId}:${key}`;
    const prev = counts.get(id);
    counts.set(id, { typeId: e.typeId, key, count: (prev?.count ?? 0) + 1 });
  }
  const latest = new Map<string, JournalEntry>();
  for (const e of allEntries) {
    if (!tracked.has(e.typeId)) continue;
    const id = `${e.typeId}:${medKey(e.title)}`;
    if (!counts.has(id)) continue;
    const prev = latest.get(id);
    if (!prev || e.at > prev.at) latest.set(id, e);
  }
  return [...counts.entries()]
    .map(([id, row]) => {
      const last = latest.get(id)!;
      const hue = titleColors.find((c) => c.typeId === row.typeId && c.key === row.key)?.hue ?? null;
      return { key: id, name: last.title, count: row.count, lastAt: last.at, hue };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Food At a glance: most-eaten foods in the period, with when each was last eaten. */
export function foodGlance(periodEntries: readonly LogEntry[], allLog: readonly LogEntry[]): { name: string; count: number; lastDate: string }[] {
  const counts = new Map<string, number>();
  for (const e of periodEntries) {
    const key = e.name.trim().toLowerCase();
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const latest = new Map<string, LogEntry>();
  for (const e of allLog) {
    const key = e.name.trim().toLowerCase();
    if (!counts.has(key)) continue;
    const prev = latest.get(key);
    if (!prev || e.date > prev.date || (e.date === prev.date && e.createdAt > prev.createdAt)) latest.set(key, e);
  }
  return [...counts.entries()]
    .map(([key, count]) => {
      const last = latest.get(key)!;
      return { name: last.name, count, lastDate: last.date };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 10);
}

/** Calendar dots: one per type when several types show; one per title when a single tracked type is selected. */
export function dayDots(
  entries: readonly JournalEntry[],
  types: readonly JournalType[],
  titleColors: readonly TitleColor[],
  filter: readonly string[]
): { key: string; hue: number }[] {
  if (filter.length === 1) {
    const type = types.find((t) => t.id === filter[0]);
    if (type?.trackByTitle) {
      const seen = new Set<string>();
      const dots: { key: string; hue: number }[] = [];
      for (const e of entries) {
        const key = medKey(e.title);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        const hue = titleColors.find((c) => c.typeId === type.id && c.key === key)?.hue ?? type.hue;
        dots.push({ key, hue });
      }
      return dots;
    }
  }
  const seen = new Set<string>();
  const dots: { key: string; hue: number }[] = [];
  for (const e of entries) {
    if (seen.has(e.typeId)) continue;
    seen.add(e.typeId);
    const type = types.find((t) => t.id === e.typeId);
    dots.push({ key: e.typeId, hue: type?.hue ?? 200 });
  }
  return dots;
}

/** A short spoken summary of one day for a calendar cell. */
export function daySummaryText(entries: readonly JournalEntry[], types: readonly JournalType[]): string {
  const counts = new Map<string, number>();
  for (const e of entries) counts.set(e.typeId, (counts.get(e.typeId) ?? 0) + 1);
  return [...counts.entries()]
    .map(([id, n]) => {
      const name = types.find((t) => t.id === id)?.name ?? 'entry';
      return `${n} ${name.toLowerCase()}`;
    })
    .join(', ');
}
