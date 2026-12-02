import { sumNutrients, type Nutrients } from './nutrition.ts';
import type { PlanEntry } from './storage.ts';

export interface DaySummary {
  kcal: number;
  count: number;
  nutrients: Nutrients;
}

function summarizeByDate(items: { date: string; nutrients: Nutrients }[]): Map<string, DaySummary> {
  const grouped = new Map<string, Nutrients[]>();
  for (const item of items) {
    const list = grouped.get(item.date);
    if (list) list.push(item.nutrients);
    else grouped.set(item.date, [item.nutrients]);
  }
  const out = new Map<string, DaySummary>();
  for (const [date, list] of grouped) {
    const nutrients = sumNutrients(list);
    out.set(date, {
      kcal: nutrients.calories ?? 0,
      count: list.length,
      nutrients,
    });
  }
  return out;
}

export function summarizePlanByDate(plan: PlanEntry[]): Map<string, DaySummary> {
  return summarizeByDate(plan);
}

/**
 * The most recent day before today that still has planned meals, or null.
 * It may be several days back, so a few days away from the app don't wipe a plan unseen.
 */
export function pendingPlanDay(plan: PlanEntry[], today: string): string | null {
  let latest: string | null = null;
  for (const e of plan) {
    if (e.date < today && (latest === null || e.date > latest)) latest = e.date;
  }
  return latest;
}

/** Planned meals on the pending day, in the order they were planned. */
export function pendingPlanItems(plan: PlanEntry[], day: string): PlanEntry[] {
  return plan.filter((e) => e.date === day).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
}

/** Drop plans from before the pending day without asking. Returns the same array when nothing changes. */
export function dropOlderThanPending(plan: PlanEntry[], today: string): PlanEntry[] {
  const day = pendingPlanDay(plan, today);
  if (day === null || !plan.some((e) => e.date < day)) return plan;
  return plan.filter((e) => e.date >= day);
}

/** Drop every plan before today (closing the prompt). Returns the same array when nothing changes. */
export function dropPastPlans(plan: PlanEntry[], today: string): PlanEntry[] {
  return plan.some((e) => e.date < today) ? plan.filter((e) => e.date >= today) : plan;
}
