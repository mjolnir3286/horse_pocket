/**
 * History tab helpers: the log grouped by day, how far back History can go, and week stepping.
 * Pure TypeScript so `node --test` can run it.
 */
import { shiftDay, startOfWeek } from './dates.ts';
import { sumNutrients, type Nutrients } from './nutrition.ts';
import { MEALS, type LogEntry } from './storage.ts';

export interface DaySummary {
  kcal: number;
  count: number;
  nutrients: Nutrients;
}

/** The log grouped by day. Built once per change, so showing a day or week never scans the whole log. */
export function indexLogByDate(log: LogEntry[]): Map<string, LogEntry[]> {
  const out = new Map<string, LogEntry[]>();
  for (const entry of log) {
    const list = out.get(entry.date);
    if (list) list.push(entry);
    else out.set(entry.date, [entry]);
  }
  return out;
}

/** Entries for one day, in the order they were logged. */
export function entriesForDay(index: Map<string, LogEntry[]>, date: string): LogEntry[] {
  return [...(index.get(date) ?? [])].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
}

export interface HistoryBounds {
  /** First day History can show: the first logged day, or today when nothing is logged. */
  minDay: string;
  /** Last day History can show: today. */
  maxDay: string;
  minWeekStart: string;
  maxWeekStart: string;
}

export function historyBounds(index: Map<string, LogEntry[]>, today: string): HistoryBounds {
  let minDay = today;
  for (const date of index.keys()) {
    if (date < minDay) minDay = date;
  }
  return { minDay, maxDay: today, minWeekStart: startOfWeek(minDay), maxWeekStart: startOfWeek(today) };
}

/** Totals for the seven days of one week only. */
export function summarizeWeek(index: Map<string, LogEntry[]>, weekStart: string): Map<string, DaySummary> {
  const out = new Map<string, DaySummary>();
  for (let i = 0; i < 7; i += 1) {
    const day = shiftDay(weekStart, i);
    const entries = index.get(day);
    if (!entries || entries.length === 0) continue;
    const nutrients = sumNutrients(entries.map((e) => e.nutrients));
    out.set(day, { kcal: nutrients.calories ?? 0, count: entries.length, nutrients });
  }
  return out;
}

/** Four fixed meal-dot slots: Breakfast, Lunch, Dinner, Snacks. Empty slots stay blank. */
export function mealDotSlots(entries: readonly Pick<LogEntry, 'meal'>[]): boolean[] {
  return MEALS.map((meal) => entries.some((e) => e.meal === meal.key));
}

/** Move a week back or forward, keeping the weekday and staying inside History. */
export function stepWeek(date: string, deltaWeeks: number, bounds: HistoryBounds): string {
  const next = shiftDay(date, deltaWeeks * 7);
  if (next < bounds.minDay) return bounds.minDay;
  if (next > bounds.maxDay) return bounds.maxDay;
  return next;
}
