/** Planning calculators. Pure TypeScript so `node --test` can run it. */
import type { CompoundFreq, ContribFreq, PlanState } from './data.ts';

export const CONTRIB_PERIODS: Record<ContribFreq, number> = { weekly: 52, biweekly: 26, monthly: 12 };
export const COMPOUND_PERIODS: Record<CompoundFreq, number> = { daily: 365, monthly: 12, annually: 1 };

/** Most points a chart draws. */
const MAX_POINTS = 60;

export interface GoalPoint {
  period: number;
  balance: number;
}

export interface SavingsGoalResult {
  periods: number;
  periodsPerYear: number;
  contributed: number;
  interest: number;
  points: GoalPoint[];
}

/** How many contributions it takes to reach a goal, with interest compounding each period. */
export function savingsGoal(state: PlanState['savingsGoal']): SavingsGoalResult {
  const { goal, contribution, freq, rate } = state;
  const ppy = CONTRIB_PERIODS[freq];
  const r = rate / 100 / ppy;
  let periods = 0;
  if (goal > 0 && contribution > 0) {
    if (r === 0) {
      periods = Math.ceil(goal / contribution);
    } else {
      periods = Math.ceil(Math.log(1 + (goal * r) / contribution) / Math.log(1 + r));
    }
    if (!Number.isFinite(periods)) periods = 0;
  }
  const balanceAt = (n: number) => (r === 0 ? contribution * n : (contribution * ((1 + r) ** n - 1)) / r);
  const points: GoalPoint[] = [];
  if (periods > 0) {
    const step = Math.max(1, Math.ceil(periods / MAX_POINTS));
    for (let n = 0; n <= periods; n += step) points.push({ period: n, balance: Math.min(balanceAt(n), goal) });
    if (points[points.length - 1].period !== periods) points.push({ period: periods, balance: goal });
  }
  const contributed = contribution * periods;
  return { periods, periodsPerYear: ppy, contributed, interest: Math.max(0, goal - contributed), points };
}

export interface YearPoint {
  year: number;
  value: number;
  baseline: number;
}

export interface GrowthResult {
  points: YearPoint[];
  final: number;
  baseline: number;
  gain: number;
}

function growth(points: YearPoint[]): GrowthResult {
  const last = points[points.length - 1];
  const final = last?.value ?? 0;
  const baseline = last?.baseline ?? 0;
  return { points, final, baseline, gain: final - baseline };
}

export function compoundInterest(state: PlanState['compoundInterest']): GrowthResult {
  const { principal, rate, compFreq, years } = state;
  if (principal <= 0 || years <= 0) return growth([]);
  const n = COMPOUND_PERIODS[compFreq];
  const r = rate / 100;
  return growth(
    Array.from({ length: years + 1 }, (_, year) => ({
      year,
      value: principal * (1 + r / n) ** (n * year),
      baseline: principal,
    }))
  );
}

/** Growth of a starting amount plus monthly contributions, compounding monthly. */
export function investmentReturn(state: PlanState['investmentReturn']): GrowthResult {
  const { initial, monthly, rate, years } = state;
  if (years <= 0 || (initial <= 0 && monthly <= 0)) return growth([]);
  const r = rate / 100 / 12;
  return growth(
    Array.from({ length: years + 1 }, (_, year) => {
      const n = year * 12;
      const value = r === 0 ? initial + monthly * n : initial * (1 + r) ** n + (monthly * ((1 + r) ** n - 1)) / r;
      return { year, value, baseline: initial + monthly * n };
    })
  );
}

export function formatShort(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  return `$${Math.round(value)}`;
}

/** Axis label for a number of contribution periods. */
export function formatPeriodLabel(n: number, freq: ContribFreq): string {
  if (n === 0) return 'Now';
  if (freq === 'monthly' && n < 24) return `${n}mo`;
  if (freq === 'weekly' && n < 52) return `${n}wk`;
  const years = n / CONTRIB_PERIODS[freq];
  return `${Number(years.toFixed(years < 5 ? 1 : 0))}y`;
}

export function formatTimeToGoal(periods: number, freq: ContribFreq): string {
  if (periods <= 0) return '—';
  const ppy = CONTRIB_PERIODS[freq];
  if (freq === 'monthly') {
    if (periods === 1) return '1 month';
    if (periods < 24) return `${periods} months`;
  }
  if (freq === 'weekly' && periods < 52) return `${periods} weeks`;
  if (freq === 'biweekly') {
    const months = Math.round((periods / ppy) * 12);
    if (months < 24) return `${months} month${months !== 1 ? 's' : ''}`;
  }
  const years = periods / ppy;
  return years < 1.5 ? '1 year' : `${years.toFixed(1)} years`;
}
