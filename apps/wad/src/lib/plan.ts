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

export interface InvestmentPoint extends YearPoint {
  /** What-if range: the value at 2 percentage points below and above the entered annual return. */
  low: number;
  high: number;
}

export interface InvestmentResult extends Omit<GrowthResult, 'points'> {
  points: InvestmentPoint[];
  /** True when an inflation rate above 0% is set, so figures are inflation-adjusted. */
  real: boolean;
}

/** Annual-return offset, in percentage points, for the what-if range. */
export const WHAT_IF_SPREAD = 2;

/** Balance after `n` monthly periods of `monthlyRate` growth, from `initial` plus `monthly` at each period end. */
function balanceAfter(initial: number, monthly: number, monthlyRate: number, n: number): number {
  if (monthlyRate === 0) return initial + monthly * n;
  const grown = (1 + monthlyRate) ** n;
  return initial * grown + (monthly * (grown - 1)) / monthlyRate;
}

/**
 * Growth of a starting amount plus monthly contributions, compounding monthly.
 * With annual inflation above 0%, every figure is inflation-adjusted: balances are divided by
 * inflation over the years elapsed, and each monthly contribution is deflated for when it was made.
 */
export function investmentReturn(state: PlanState['investmentReturn']): InvestmentResult {
  const { initial, monthly, rate, years } = state;
  const inflation = state.inflation ?? 0;
  const empty = { ...growth([]), points: [], real: false };
  if (years <= 0 || (initial <= 0 && monthly <= 0)) return empty;
  const real = inflation > 0;
  const inf = inflation / 100;
  // Today's-dollar value of one unit paid at the end of month m.
  const deflator = (m: number) => (real ? (1 + inf) ** (-m / 12) : 1);
  const rates = [rate, rate - WHAT_IF_SPREAD, rate + WHAT_IF_SPREAD].map((pct) => pct / 100 / 12);
  const points: InvestmentPoint[] = [];
  for (let year = 0; year <= years; year++) {
    const n = year * 12;
    const [value, low, high] = rates.map((r) => balanceAfter(initial, monthly, r, n) * deflator(n));
    let contributed = initial + monthly * n;
    if (real && monthly > 0) {
      // Sum of monthly / (1 + inf)^(m/12) for m = 1..n, a geometric series.
      const q = (1 + inf) ** (-1 / 12);
      contributed = initial + (monthly * q * (1 - q ** n)) / (1 - q);
    }
    points.push({ year, value, baseline: contributed, low, high });
  }
  const last = points[points.length - 1];
  return { points, final: last.value, baseline: last.baseline, gain: last.value - last.baseline, real };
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
