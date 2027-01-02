/**
 * Daily water counter. Pure TypeScript so `node --test` can run it. Amounts are stored in fluid
 * ounces. Water never touches calorie totals.
 */

export interface WaterSettings {
  /** Daily goal in fl oz, or null for none. */
  goalFlOz: number | null;
}

export interface WaterDay {
  /** Local day, YYYY-MM-DD. */
  date: string;
  flOz: number;
}

export interface WaterData {
  settings: WaterSettings;
  days: WaterDay[];
}

export const WATER_STEP_FL_OZ = 4;
export const MAX_DAY_FL_OZ = 999;
export const MAX_GOAL_FL_OZ = 999;
const MAX_DAYS = 3660;

export const DEFAULT_WATER_SETTINGS: WaterSettings = { goalFlOz: null };

export const emptyWater = (): WaterData => ({ settings: { ...DEFAULT_WATER_SETTINGS }, days: [] });

const round2 = (n: number) => Math.round(n * 100) / 100;

export function formatWater(flOz: number): string {
  return `${round2(flOz).toLocaleString(undefined, { maximumFractionDigits: 2 })} fl oz`;
}

export const waterFor = (days: readonly WaterDay[], date: string): number => days.find((d) => d.date === date)?.flOz ?? 0;

const writeDay = (days: readonly WaterDay[], date: string, flOz: number): WaterDay[] => {
  const next = Math.min(MAX_DAY_FL_OZ, Math.max(0, round2(flOz)));
  const rest = days.filter((d) => d.date !== date);
  return next === 0 ? rest : [...rest, { date, flOz: next }].sort((a, b) => (a.date < b.date ? -1 : 1));
};

/** Adds or removes water for a day. Never below zero or above the daily cap. A zero day is dropped. */
export function adjustWater(days: readonly WaterDay[], date: string, deltaFlOz: number): WaterDay[] {
  return writeDay(days, date, waterFor(days, date) + deltaFlOz);
}

/** Sets a day's total. Never below zero or above the daily cap. */
export function setWater(days: readonly WaterDay[], date: string, flOz: number): WaterDay[] {
  return writeDay(days, date, flOz);
}

/**
 * Parse a typed day's total. Empty or invalid leaves the total unchanged (`null`).
 * A valid number is clamped to 0 through 999. Never capped at the water target.
 */
export function parseWaterTotal(raw: string): number | null {
  const t = raw.trim();
  if (t === '') return null;
  if (!/^\d{1,3}([.]\d+)?$/.test(t) && !/^\d{1,3}$/.test(t)) {
    const n = Number(t.replace(',', '.'));
    if (!Number.isFinite(n)) return null;
    return Math.min(MAX_DAY_FL_OZ, Math.max(0, round2(n)));
  }
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  return Math.min(MAX_DAY_FL_OZ, Math.max(0, round2(n)));
}

/** Rebuilds water data from known fields only, so stored or imported data can't carry anything else. */
export function cleanWater(raw: unknown): WaterData {
  const out = emptyWater();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const o = raw as Record<string, unknown>;
  const s = o.settings && typeof o.settings === 'object' && !Array.isArray(o.settings) ? (o.settings as Record<string, unknown>) : {};
  const goal = typeof s.goalFlOz === 'number' && Number.isFinite(s.goalFlOz) ? round2(s.goalFlOz) : null;
  out.settings = {
    goalFlOz: goal != null && goal > 0 ? Math.min(goal, MAX_GOAL_FL_OZ) : null,
  };
  if (Array.isArray(o.days)) {
    const byDate = new Map<string, number>();
    for (const item of o.days) {
      if (!item || typeof item !== 'object') continue;
      const d = item as Record<string, unknown>;
      if (typeof d.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) continue;
      if (typeof d.flOz !== 'number' || !Number.isFinite(d.flOz) || d.flOz <= 0) continue;
      byDate.set(d.date, Math.min(MAX_DAY_FL_OZ, round2(d.flOz)));
    }
    out.days = [...byDate]
      .map(([date, flOz]) => ({ date, flOz }))
      .sort((a, b) => (a.date < b.date ? -1 : 1))
      .slice(-MAX_DAYS);
  }
  return out;
}
