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
export function rollingAverage(log: readonly LogEntry[], days: readonly string[], throughDay?: string): (number | null)[] {
  const totals = new Map<string, number>();
  for (const e of log) totals.set(e.date, (totals.get(e.date) ?? 0) + (e.nutrients.calories ?? 0));
  const logged = new Set(log.map((e) => e.date));
  const firstLogged = days.find((day) => logged.has(day));
  return days.map((day) => {
    if (!firstLogged || day < firstLogged) return null;
    if (throughDay && day > throughDay) return null;
    let sum = 0;
    let n = 0;
    for (let i = 0; i < 7; i += 1) {
      sum += totals.get(shiftDay(day, -i)) ?? 0;
      n += 1;
    }
    return n === 7 ? sum / 7 : null;
  });
}

/** Last day in the month that has calories logged. */
export function lastDayWithData(log: readonly LogEntry[], days: readonly string[]): string | undefined {
  const totals = new Set(log.filter((e) => (e.nutrients.calories ?? 0) > 0).map((e) => e.date));
  for (let i = days.length - 1; i >= 0; i -= 1) if (totals.has(days[i])) return days[i];
  return undefined;
}

/** X-axis ticks at day 1, 8, 15, 22, 29, and the month's last day. */
export function monthTickDays(days: readonly string[]): string[] {
  if (days.length === 0) return [];
  const prefix = days[0].slice(0, 8);
  const ticks = ['01', '08', '15', '22', '29'].map((d) => `${prefix}${d}`).filter((d) => days.includes(d));
  const last = days[days.length - 1];
  if (!ticks.includes(last)) ticks.push(last);
  return ticks;
}

export interface WeightPoint {
  day: string;
  weightKg: number;
  recorded: boolean;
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
  if (before) out.push({ day: start, weightKg: before.weightKg, recorded: false });
  for (const p of inside) out.push({ day: p.day, weightKg: p.weightKg, recorded: true });
  if (after) out.push({ day: end, weightKg: after.weightKg, recorded: false });
  if (out.length === 1) out.push({ day: end, weightKg: out[0].weightKg, recorded: false });
  return out;
}
