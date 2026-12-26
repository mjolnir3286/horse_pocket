/** Planning calculators. Pure TypeScript so `node --test` can run it. */
import { MAX_YEARS, type CompoundFreq, type ContribFreq, type PlanState } from './data.ts';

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

/** Longest payoff simulated: 100 years of monthly payments. */
export const MAX_PAYOFF_MONTHS = MAX_YEARS * 12;

/** Balances below half a cent count as paid off. */
const PAID_OFF = 0.005;

export interface PayoffPoint {
  month: number;
  /** Remaining balance on the schedule being shown (with any extra payment). */
  balance: number;
  /** Remaining balance with no extra payment. Same as `balance` when there is no extra payment. */
  baseline: number;
}

export interface PayoffResult {
  /** False when the inputs are missing or don't give a payoff. */
  ok: boolean;
  /** Set when the result can't be shown, such as a payment that doesn't cover the monthly interest. */
  message: string | null;
  /** Fixed term: the standard monthly payment for the term, without any extra. Monthly payment: the entered payment. */
  monthlyPayment: number;
  /** Months until paid off (with any extra payment). */
  months: number;
  totalInterest: number;
  totalPaid: number;
  /** Fixed term with an extra payment: months and interest saved compared with no extra payment. */
  timeSaved: number;
  interestSaved: number;
  /** True when an extra payment speeds up a Fixed term payoff, so the chart draws the no-extra baseline. */
  hasExtra: boolean;
  points: PayoffPoint[];
}

interface Schedule {
  /** Balance after each month, starting with month 0. */
  balances: number[];
  months: number;
  interest: number;
  paid: number;
  paidOff: boolean;
  /** True when a payment didn't cover that month's interest. */
  stuck: boolean;
}

/** Pays `balance` down month by month with `payment` each month, up to `limit` months. */
function amortize(balance: number, monthlyRate: number, payment: number, limit: number): Schedule {
  const balances = [balance];
  let left = balance;
  let interest = 0;
  let paid = 0;
  let months = 0;
  let stuck = false;
  while (left > PAID_OFF && months < limit) {
    const charge = left * monthlyRate;
    if (payment <= charge + 1e-9) {
      stuck = true;
      break;
    }
    const pay = Math.min(payment, left + charge);
    left = Math.max(0, left + charge - pay);
    interest += charge;
    paid += pay;
    months++;
    balances.push(left > PAID_OFF ? left : 0);
  }
  return { balances, months, interest, paid, paidOff: left <= PAID_OFF, stuck };
}

/** Standard amortized payment that pays `balance` off in `n` months. */
export function amortizedPayment(balance: number, monthlyRate: number, n: number): number {
  if (n <= 0) return 0;
  if (monthlyRate === 0) return balance / n;
  return (balance * monthlyRate) / (1 - (1 + monthlyRate) ** -n);
}

function sampleMonths(last: number): number[] {
  const step = Math.max(1, Math.ceil(last / MAX_POINTS));
  const months: number[] = [];
  for (let m = 0; m <= last; m += step) months.push(m);
  if (months[months.length - 1] !== last) months.push(last);
  return months;
}

const noPayoff = (message: string | null = null): PayoffResult => ({
  ok: false,
  message,
  monthlyPayment: 0,
  months: 0,
  totalInterest: 0,
  totalPaid: 0,
  timeSaved: 0,
  interestSaved: 0,
  hasExtra: false,
  points: [],
});

const money = (value: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

/** Loan & debt payoff, in Fixed term (loans) or Monthly payment (credit cards) mode. */
export function payoff(state: PlanState['payoff']): PayoffResult {
  const { mode, balance, apr } = state;
  if (!(balance > 0)) return noPayoff();
  const r = apr / 100 / 12;

  if (mode === 'payment') {
    const payment = state.payment;
    if (!(payment > 0)) return noPayoff();
    const firstInterest = balance * r;
    if (payment <= firstInterest + 1e-9) return noPayoff(`Payment doesn't cover monthly interest (${money(firstInterest)}).`);
    const run = amortize(balance, r, payment, MAX_PAYOFF_MONTHS);
    if (!run.paidOff) return noPayoff('Not paid off within 100 years at this payment.');
    const points = sampleMonths(run.months).map((month) => ({ month, balance: run.balances[month], baseline: run.balances[month] }));
    return { ...noPayoff(), ok: true, monthlyPayment: payment, months: run.months, totalInterest: run.interest, totalPaid: run.paid, points };
  }

  const termMonths = Math.min(state.termUnit === 'years' ? state.term * 12 : state.term, MAX_PAYOFF_MONTHS);
  if (!(termMonths > 0)) return noPayoff();
  const monthlyPayment = amortizedPayment(balance, r, termMonths);
  const base = amortize(balance, r, monthlyPayment, MAX_PAYOFF_MONTHS);
  const extra = state.extra > 0 ? state.extra : 0;
  const fast = extra > 0 ? amortize(balance, r, monthlyPayment + extra, MAX_PAYOFF_MONTHS) : base;
  const last = Math.max(base.months, fast.months);
  const at = (run: Schedule, month: number) => (month >= run.months ? 0 : run.balances[month]);
  const points = sampleMonths(last).map((month) => ({ month, balance: at(fast, month), baseline: at(base, month) }));
  return {
    ok: true,
    message: null,
    monthlyPayment,
    months: fast.months,
    totalInterest: fast.interest,
    totalPaid: fast.paid,
    timeSaved: extra > 0 ? Math.max(0, base.months - fast.months) : 0,
    interestSaved: extra > 0 ? Math.max(0, base.interest - fast.interest) : 0,
    hasExtra: extra > 0,
    points,
  };
}

/** Payoff time in years and months, such as "8 months", "1 year", or "2 years 3 months". */
export function formatPayoffTime(months: number): string {
  if (months <= 0) return '—';
  if (months < 12) return `${months} month${months !== 1 ? 's' : ''}`;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const y = `${years} year${years !== 1 ? 's' : ''}`;
  return rest === 0 ? y : `${y} ${rest} month${rest !== 1 ? 's' : ''}`;
}

/** Axis label for a payoff month. */
export function formatMonthLabel(month: number): string {
  if (month === 0) return 'Now';
  if (month < 24) return `${month}mo`;
  const years = month / 12;
  return `${Number(years.toFixed(years < 5 ? 1 : 0))}y`;
}
