/**
 * Daily water counter. Pure TypeScript so `node --test` can run it. Amounts are stored in fluid
 * ounces; the unit setting only changes how they are shown and how big one tap is. Water never
 * touches calorie totals.
 */

export type WaterUnit = 'cups' | 'floz';

export interface WaterSettings {
  unit: WaterUnit;
  /** Daily goal in fl oz, or null for none. */
  goalFlOz: number | null;
  /** Show the counter on History. */
  show: boolean;
  /** Collapsed to one row. */
  collapsed: boolean;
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

export const FL_OZ_PER_CUP = 8;
export const MAX_DAY_FL_OZ = 2000;
export const MAX_GOAL_FL_OZ = 1000;
const MAX_DAYS = 3660;

export const DEFAULT_WATER_SETTINGS: WaterSettings = { unit: 'cups', goalFlOz: null, show: true, collapsed: false };

export const emptyWater = (): WaterData => ({ settings: { ...DEFAULT_WATER_SETTINGS }, days: [] });

const round2 = (n: number) => Math.round(n * 100) / 100;

/** One tap: a cup, or 4 fl oz. */
export const stepFlOz = (unit: WaterUnit): number => (unit === 'cups' ? FL_OZ_PER_CUP : 4);

export const toUnit = (flOz: number, unit: WaterUnit): number => round2(unit === 'cups' ? flOz / FL_OZ_PER_CUP : flOz);
export const fromUnit = (value: number, unit: WaterUnit): number => round2(unit === 'cups' ? value * FL_OZ_PER_CUP : value);
export const unitLabel = (unit: WaterUnit): string => (unit === 'cups' ? 'cups' : 'fl oz');

export function formatWater(flOz: number, unit: WaterUnit): string {
  return `${toUnit(flOz, unit).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${unitLabel(unit)}`;
}

export const waterFor = (days: readonly WaterDay[], date: string): number => days.find((d) => d.date === date)?.flOz ?? 0;

/** Adds or removes water for a day. Never below zero or above the daily cap. A zero day is dropped. */
export function adjustWater(days: readonly WaterDay[], date: string, deltaFlOz: number): WaterDay[] {
  const next = Math.min(MAX_DAY_FL_OZ, Math.max(0, round2(waterFor(days, date) + deltaFlOz)));
  const rest = days.filter((d) => d.date !== date);
  return next === 0 ? rest : [...rest, { date, flOz: next }].sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Rebuilds water data from known fields only, so stored or imported data can't carry anything else. */
export function cleanWater(raw: unknown): WaterData {
  const out = emptyWater();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const o = raw as Record<string, unknown>;
  const s = o.settings && typeof o.settings === 'object' && !Array.isArray(o.settings) ? (o.settings as Record<string, unknown>) : {};
  const goal = typeof s.goalFlOz === 'number' && Number.isFinite(s.goalFlOz) ? round2(s.goalFlOz) : null;
  out.settings = {
    unit: s.unit === 'floz' ? 'floz' : 'cups',
    goalFlOz: goal != null && goal > 0 ? Math.min(goal, MAX_GOAL_FL_OZ) : null,
    show: s.show !== false,
    collapsed: s.collapsed === true,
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
