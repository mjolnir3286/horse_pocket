/**
 * Profile month graphs: calories eaten and weight. Pure TypeScript so `node --test` can run it.
 */
import { dayKey, parseDayKey, shiftDay } from './dates.ts';
import type { ProfilePoint } from './profileHistory.ts';
import type { LogEntry } from './storage.ts';

export function monthDayKeys(monthKey: string): string[] {
  const start = `${monthKey.slice(0, 7)}-01`;
  const d = parseDayKey(start);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return Array.from({ length: last }, (_, i) => shiftDay(start, i));
}

export function shiftMonth(monthKey: string, delta: number): string {
  const d = parseDayKey(`${monthKey.slice(0, 7)}-01`);
  d.setMonth(d.getMonth() + delta);
  return dayKey(d).slice(0, 7);
}

export function monthLabel(monthKey: string): string {
  return parseDayKey(`${monthKey.slice(0, 7)}-01`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

/** Calories eaten on each day. Missing days are 0. */
export function kcalByDay(log: readonly LogEntry[], days: readonly string[]): number[] {
  const totals = new Map<string, number>();
  for (const e of log) totals.set(e.date, (totals.get(e.date) ?? 0) + (e.nutrients.calories ?? 0));
  return days.map((day) => totals.get(day) ?? 0);
}

/** 7-day rolling average ending on each day, using earlier days outside the window when needed. */
export function rollingAverage(log: readonly LogEntry[], days: readonly string[]): (number | null)[] {
  const totals = new Map<string, number>();
  for (const e of log) totals.set(e.date, (totals.get(e.date) ?? 0) + (e.nutrients.calories ?? 0));
  return days.map((day) => {
    let sum = 0;
    let n = 0;
    for (let i = 0; i < 7; i += 1) {
      sum += totals.get(shiftDay(day, -i)) ?? 0;
      n += 1;
    }
    return n === 7 ? sum / 7 : null;
  });
}

export interface WeightPoint {
  day: string;
  weightKg: number;
}

/** Weight updates in the month, plus the last before and the next after so quiet months stay flat. */
export function weightSeries(history: readonly ProfilePoint[], days: readonly string[]): WeightPoint[] {
  const points = history
    .filter((p) => p.weightKg != null)
    .map((p) => ({ day: dayKey(new Date(p.at)), weightKg: p.weightKg as number, at: p.at }))
    .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  if (points.length === 0 || days.length === 0) return [];
  const start = days[0];
  const end = days[days.length - 1];
  const before = [...points].reverse().find((p) => p.day < start);
  const inside = points.filter((p) => p.day >= start && p.day <= end);
  const after = points.find((p) => p.day > end);
  const out: WeightPoint[] = [];
  if (before) out.push({ day: start, weightKg: before.weightKg });
  for (const p of inside) out.push({ day: p.day, weightKg: p.weightKg });
  if (after) out.push({ day: end, weightKg: after.weightKg });
  if (out.length === 1) out.push({ day: end, weightKg: out[0].weightKg });
  return out;
}
