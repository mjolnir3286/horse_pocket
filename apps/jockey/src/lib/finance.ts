/** Finance calculators: tip, tax and split, discount, markup and margin, pay rates, loans and compound interest. Pure TypeScript. */
import { fix, num } from './format.ts';

export type Inputs = Record<string, string>;

/** `null`: not enough input yet. */
export type Calc<T> = { ok: true; value: T } | { ok: false; error: string } | null;

type Read = { kind: 'empty' } | { kind: 'bad' } | { kind: 'ok'; n: number };

function read(text: string | undefined): Read {
  if (!(text ?? '').trim()) return { kind: 'empty' };
  const n = num(text);
  return n === null ? { kind: 'bad' } : { kind: 'ok', n };
}

const NOT_NUMBER = "That isn't a number.";
const TOO_LARGE = 'That number is too large.';
const finite = (...xs: number[]) => xs.every((x) => Number.isFinite(x));

/** Money with thousands separators and two decimals: 1234.5 → "$1,234.50". */
export function money(n: number): string {
  if (!Number.isFinite(n)) return '—';
  const s = fix(Math.abs(n), 2);
  const [whole, frac] = s.split('.');
  return (n < 0 && s !== '0.00' ? '−$' : '$') + whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + frac;
}

/** A percent with up to two decimals, trailing zeros trimmed: 33.333 → "33.33%", 20 → "20%". */
export function pct(n: number, decimals = 2): string {
  if (!Number.isFinite(n)) return '—';
  const s = fix(n, decimals).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  const [whole, frac] = s.replace('-', '').split('.');
  return (s.startsWith('-') && s !== '-0' ? '−' : '') + whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (frac ? '.' + frac : '') + '%';
}

/** Months as "3 yr 2 mo". */
export function monthsText(months: number): string {
  const y = Math.floor(months / 12);
  const m = months - y * 12;
  const parts: string[] = [];
  if (y > 0) parts.push(`${y.toLocaleString('en-US')} yr`);
  if (m > 0 || y === 0) parts.push(`${m} mo`);
  return parts.join(' ');
}

// ---------------------------------------------------------------- Tip, Tax & Split

export interface TipResult {
  tax: number;
  tip: number;
  total: number;
  perPerson: number;
  split: number;
}

/** Tip is figured on the pre-tax subtotal. Empty tax or tip counts as 0; an empty split counts as 1. */
export function tipTaxSplit(v: Inputs): Calc<TipResult> {
  const sub = read(v.subtotal);
  const tax = read(v.tax);
  const tip = read(v.tip);
  const split = read(v.split);
  if ([sub, tax, tip, split].some((r) => r.kind === 'bad')) return { ok: false, error: NOT_NUMBER };
  if ([sub, tax, tip, split].every((r) => r.kind === 'empty')) return null;
  if (sub.kind !== 'ok') return null;
  if (sub.n < 0) return { ok: false, error: "Subtotal can't be negative." };
  const taxPct = tax.kind === 'ok' ? tax.n : 0;
  const tipPct = tip.kind === 'ok' ? tip.n : 0;
  if (taxPct < 0 || tipPct < 0) return { ok: false, error: "Tax and tip can't be negative." };
  let people = 1;
  if (split.kind === 'ok') {
    if (!Number.isInteger(split.n) || split.n < 1) return { ok: false, error: 'Split must be a whole number, 1 or more.' };
    people = split.n;
  }
  const taxAmt = (sub.n * taxPct) / 100;
  const tipAmt = (sub.n * tipPct) / 100;
  const total = sub.n + taxAmt + tipAmt;
  if (!finite(taxAmt, tipAmt, total)) return { ok: false, error: TOO_LARGE };
  return { ok: true, value: { tax: taxAmt, tip: tipAmt, total, perPerson: total / people, split: people } };
}

// ---------------------------------------------------------------- Discount, Markup & Margin

export type PriceMode = 'discount' | 'markup';
export const isPriceMode = (s: string | undefined): s is PriceMode => s === 'discount' || s === 'markup';

export interface DiscountResult {
  savings: number;
  sale: number;
  tax: number;
  final: number;
}

export function discountSale(v: Inputs): Calc<DiscountResult> {
  const price = read(v.original);
  const disc = read(v.discount);
  const tax = read(v.saleTax);
  if ([price, disc, tax].some((r) => r.kind === 'bad')) return { ok: false, error: NOT_NUMBER };
  if ([price, disc, tax].every((r) => r.kind === 'empty')) return null;
  if (price.kind !== 'ok') return null;
  if (price.n < 0) return { ok: false, error: "Price can't be negative." };
  const d = disc.kind === 'ok' ? disc.n : 0;
  const t = tax.kind === 'ok' ? tax.n : 0;
  if (d < 0 || d > 100) return { ok: false, error: 'Discount must be from 0% to 100%.' };
  if (t < 0) return { ok: false, error: "Tax can't be negative." };
  const savings = (price.n * d) / 100;
  const sale = price.n - savings;
  const taxAmt = (sale * t) / 100;
  const final = sale + taxAmt;
  if (!finite(savings, sale, taxAmt, final)) return { ok: false, error: TOO_LARGE };
  return { ok: true, value: { savings, sale, tax: taxAmt, final } };
}

export interface MarkupResult {
  cost: number;
  price: number;
  profit: number;
  /** Null when the selling price is 0. */
  margin: number | null;
  /** Null when the cost is 0. */
  markup: number | null;
  /** Which value was worked out from the others. */
  solved: 'price' | 'profit';
}

/**
 * Cost with a selling price gives profit, margin and markup.
 * Cost with a target markup % or margin % gives the selling price.
 * When all three are filled, the selling price wins.
 */
export function markupMargin(v: Inputs): Calc<MarkupResult> {
  const cost = read(v.cost);
  const price = read(v.price);
  const target = read(v.target);
  const kind = v.targetKind === 'margin' ? 'margin' : 'markup';
  if ([cost, price, target].some((r) => r.kind === 'bad')) return { ok: false, error: NOT_NUMBER };
  if ([cost, price, target].every((r) => r.kind === 'empty')) return null;
  if (cost.kind !== 'ok') return null;
  if (cost.n < 0) return { ok: false, error: "Cost can't be negative." };
  let sell: number;
  let solved: MarkupResult['solved'];
  if (price.kind === 'ok') {
    if (price.n < 0) return { ok: false, error: "Selling price can't be negative." };
    sell = price.n;
    solved = 'profit';
  } else if (target.kind === 'ok') {
    if (kind === 'markup') {
      if (target.n <= -100) return { ok: false, error: 'Markup must be above −100%.' };
      sell = cost.n * (1 + target.n / 100);
    } else {
      if (target.n >= 100) return { ok: false, error: 'Margin must be below 100%.' };
      sell = cost.n / (1 - target.n / 100);
    }
    solved = 'price';
  } else {
    return null;
  }
  const profit = sell - cost.n;
  if (!finite(sell, profit)) return { ok: false, error: TOO_LARGE };
  return {
    ok: true,
    value: {
      cost: cost.n,
      price: sell,
      profit,
      margin: sell === 0 ? null : (profit / sell) * 100,
      markup: cost.n === 0 ? null : (profit / cost.n) * 100,
      solved,
    },
  };
}

// ---------------------------------------------------------------- Hourly ↔ Salary

export type PayPeriod = 'hourly' | 'daily' | 'weekly' | 'biweekly' | 'semimonthly' | 'monthly' | 'annual';

export const PAY_PERIODS: readonly { id: PayPeriod; label: string }[] = [
  { id: 'hourly', label: 'Hourly' },
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'biweekly', label: 'Biweekly' },
  { id: 'semimonthly', label: 'Semi-monthly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'annual', label: 'Annual' },
];

export const isPayPeriod = (s: string | undefined): s is PayPeriod => PAY_PERIODS.some((p) => p.id === s);

export const DEFAULT_HOURS_WEEK = 40;
export const DEFAULT_WEEKS_YEAR = 52;
/** A 5-day work week. */
export const DAYS_WEEK = 5;

export interface PayBasis {
  hoursWeek: number;
  weeksYear: number;
}

/** Pay periods in a year. Biweekly is always 26, semi-monthly 24 and monthly 12. */
export function periodsPerYear(period: PayPeriod, b: PayBasis): number {
  switch (period) {
    case 'hourly':
      return b.hoursWeek * b.weeksYear;
    case 'daily':
      return DAYS_WEEK * b.weeksYear;
    case 'weekly':
      return b.weeksYear;
    case 'biweekly':
      return 26;
    case 'semimonthly':
      return 24;
    case 'monthly':
      return 12;
    case 'annual':
      return 1;
  }
}

export interface PayResult {
  basis: PayBasis;
  annual: number;
  rates: Record<PayPeriod, number>;
}

export function payRates(v: Inputs): Calc<PayResult> {
  const from: PayPeriod = isPayPeriod(v.from) ? v.from : 'hourly';
  const amount = read(v[from]);
  const hours = read(v.hoursWeek);
  const weeks = read(v.weeksYear);
  if ([amount, hours, weeks].some((r) => r.kind === 'bad')) return { ok: false, error: NOT_NUMBER };
  const hoursWeek = hours.kind === 'ok' ? hours.n : DEFAULT_HOURS_WEEK;
  const weeksYear = weeks.kind === 'ok' ? weeks.n : DEFAULT_WEEKS_YEAR;
  if (hoursWeek <= 0 || hoursWeek > 168) return { ok: false, error: 'Hours per week must be above 0 and at most 168.' };
  if (weeksYear <= 0 || weeksYear > 53) return { ok: false, error: 'Weeks per year must be above 0 and at most 53.' };
  if (amount.kind !== 'ok') return null;
  if (amount.n < 0) return { ok: false, error: "Pay can't be negative." };
  const basis = { hoursWeek, weeksYear };
  const annual = amount.n * periodsPerYear(from, basis);
  const rates = Object.fromEntries(PAY_PERIODS.map((p) => [p.id, annual / periodsPerYear(p.id, basis)])) as Record<PayPeriod, number>;
  if (!finite(annual, ...Object.values(rates))) return { ok: false, error: TOO_LARGE };
  return { ok: true, value: { basis, annual, rates } };
}

// ---------------------------------------------------------------- Loan Payment

export type TermUnit = 'years' | 'months';
export const isTermUnit = (s: string | undefined): s is TermUnit => s === 'years' || s === 'months';

export interface LoanResult {
  months: number;
  payment: number;
  totalInterest: number;
  totalPaid: number;
  extra: number;
  /** With the extra payment. Same as `months` when there is none. */
  payoffMonths: number;
  payoffInterest: number;
  payoffPaid: number;
  interestSaved: number;
}

const MAX_MONTHS = 1200;

/** Scheduled payment for a fixed-rate loan. Handles 0% APR. */
export function loanPayment(principal: number, apr: number, months: number): number {
  const r = apr / 100 / 12;
  if (r === 0) return principal / months;
  return (principal * r) / (1 - Math.pow(1 + r, -months));
}

/** Month-by-month payoff with a fixed payment. Null when the payment never covers the interest. */
function amortize(principal: number, apr: number, payment: number): { months: number; interest: number; paid: number } | null {
  const r = apr / 100 / 12;
  let balance = principal;
  let interest = 0;
  let paid = 0;
  let months = 0;
  while (balance > 1e-7 && months < MAX_MONTHS * 2) {
    const i = balance * r;
    if (payment <= i + 1e-12) return null;
    const due = Math.min(payment, balance + i);
    interest += i;
    balance = balance + i - due;
    paid += due;
    months++;
  }
  return { months, interest, paid };
}

export function loanPayoff(v: Inputs): Calc<LoanResult> {
  const principal = read(v.principal);
  const apr = read(v.apr);
  const term = read(v.term);
  const extra = read(v.extra);
  const unit: TermUnit = isTermUnit(v.termUnit) ? v.termUnit : 'years';
  if ([principal, apr, term, extra].some((r) => r.kind === 'bad')) return { ok: false, error: NOT_NUMBER };
  if ([principal, apr, term, extra].every((r) => r.kind === 'empty')) return null;
  if (principal.kind !== 'ok' || term.kind !== 'ok') return null;
  if (principal.n <= 0) return { ok: false, error: 'Loan amount must be above 0.' };
  const rate = apr.kind === 'ok' ? apr.n : 0;
  if (rate < 0) return { ok: false, error: "APR can't be negative." };
  const monthsRaw = unit === 'years' ? term.n * 12 : term.n;
  const months = Math.round(monthsRaw);
  if (term.n <= 0 || months < 1) return { ok: false, error: 'Term must be at least 1 month.' };
  if (Math.abs(monthsRaw - months) > 1e-9) return { ok: false, error: 'Term must be a whole number of months.' };
  if (months > MAX_MONTHS) return { ok: false, error: 'Term can be up to 100 years.' };
  const ex = extra.kind === 'ok' ? extra.n : 0;
  if (ex < 0) return { ok: false, error: "Extra payment can't be negative." };

  const payment = loanPayment(principal.n, rate, months);
  const base = amortize(principal.n, rate, payment);
  if (!base || !finite(payment, base.interest)) return { ok: false, error: TOO_LARGE };
  let withExtra = base;
  if (ex > 0) {
    const run = amortize(principal.n, rate, payment + ex);
    if (!run) return { ok: false, error: TOO_LARGE };
    withExtra = run;
  }
  return {
    ok: true,
    value: {
      months,
      payment,
      totalInterest: base.interest,
      totalPaid: base.paid,
      extra: ex,
      payoffMonths: withExtra.months,
      payoffInterest: withExtra.interest,
      payoffPaid: withExtra.paid,
      interestSaved: Math.max(0, base.interest - withExtra.interest),
    },
  };
}

// ---------------------------------------------------------------- Compound Interest

export type Compounding = 'daily' | 'monthly' | 'quarterly' | 'annually';
export const COMPOUNDING: readonly { id: Compounding; label: string; perYear: number }[] = [
  { id: 'daily', label: 'Daily', perYear: 365 },
  { id: 'monthly', label: 'Monthly', perYear: 12 },
  { id: 'quarterly', label: 'Quarterly', perYear: 4 },
  { id: 'annually', label: 'Annually', perYear: 1 },
];
export const isCompounding = (s: string | undefined): s is Compounding => COMPOUNDING.some((c) => c.id === s);

export type ContributionFreq = 'monthly' | 'annual';
export const isContributionFreq = (s: string | undefined): s is ContributionFreq => s === 'monthly' || s === 'annual';

/** Effective annual yield for a nominal annual rate compounded `perYear` times a year, in percent. */
export function effectiveApy(ratePct: number, perYear: number): number {
  return (Math.pow(1 + ratePct / 100 / perYear, perYear) - 1) * 100;
}

export interface CompoundResult {
  balance: number;
  contributed: number;
  interest: number;
  apy: number;
  months: number;
}

/**
 * Contributions are added at the end of each month (or year). Growth uses the equivalent rate per
 * contribution step, so any compounding frequency works with either contribution frequency.
 * Years can be fractional; a partial last month grows for that fraction.
 */
export function compoundInterest(v: Inputs): Calc<CompoundResult> {
  const principal = read(v.principal);
  const contribution = read(v.contribution);
  const rate = read(v.rate);
  const years = read(v.years);
  const comp: Compounding = isCompounding(v.compounding) ? v.compounding : 'monthly';
  const freq: ContributionFreq = isContributionFreq(v.contribFreq) ? v.contribFreq : 'monthly';
  const all = [principal, contribution, rate, years];
  if (all.some((r) => r.kind === 'bad')) return { ok: false, error: NOT_NUMBER };
  if (all.every((r) => r.kind === 'empty')) return null;
  if (principal.kind !== 'ok' && contribution.kind !== 'ok') return null;
  if (years.kind !== 'ok') return null;
  const p = principal.kind === 'ok' ? principal.n : 0;
  const c = contribution.kind === 'ok' ? contribution.n : 0;
  const rPct = rate.kind === 'ok' ? rate.n : 0;
  if (p < 0 || c < 0) return { ok: false, error: "Amounts can't be negative." };
  if (years.n < 0) return { ok: false, error: "Years can't be negative." };
  if (years.n > 100) return { ok: false, error: 'Years can be up to 100.' };
  const perYear = COMPOUNDING.find((x) => x.id === comp)!.perYear;
  if (rPct / perYear <= -100) return { ok: false, error: 'Rate is too low for that compounding.' };

  const stepsPerYear = freq === 'monthly' ? 12 : 1;
  // Growth factor for one contribution step.
  const g = Math.pow(1 + rPct / 100 / perYear, perYear / stepsPerYear);
  const totalSteps = years.n * stepsPerYear;
  const whole = Math.floor(totalSteps + 1e-9);
  const part = totalSteps - whole;
  let balance = p;
  let deposits = 0;
  for (let i = 0; i < whole; i++) {
    balance = balance * g + c;
    deposits += c;
  }
  if (part > 1e-9) balance *= Math.pow(g, part);
  const contributed = p + deposits;
  const interest = balance - contributed;
  const apy = effectiveApy(rPct, perYear);
  if (!finite(balance, contributed, interest, apy)) return { ok: false, error: TOO_LARGE };
  return { ok: true, value: { balance, contributed, interest, apy, months: Math.round(years.n * 12 * 1e6) / 1e6 } };
}

// ---------------------------------------------------------------- Reference tables

export const RULE_OF_72_RATES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15] as const;

/** Years to double at a yearly rate, by the Rule of 72 and exactly. */
export function doublingYears(ratePct: number): { rule: number; exact: number } {
  return { rule: 72 / ratePct, exact: Math.log(2) / Math.log(1 + ratePct / 100) };
}

export const APY_RATES = [1, 2, 3, 4, 5, 6, 8, 10, 12] as const;

export const MARKUP_ROWS = [10, 20, 25, 33.333333, 50, 66.666667, 100, 150, 200] as const;

export const marginFromMarkup = (markupPct: number) => (markupPct / (100 + markupPct)) * 100;
export const markupFromMargin = (marginPct: number) => (marginPct / (100 - marginPct)) * 100;

export const PAY_PERIOD_ROWS: readonly { name: string; perYear: string; note: string }[] = [
  { name: 'Hourly', perYear: '2,080', note: '40 hr × 52 wk' },
  { name: 'Daily', perYear: '260', note: '5 days × 52 wk' },
  { name: 'Weekly', perYear: '52', note: 'Every week' },
  { name: 'Biweekly', perYear: '26', note: 'Every 2 weeks' },
  { name: 'Semi-monthly', perYear: '24', note: 'Twice a month' },
  { name: 'Monthly', perYear: '12', note: 'Once a month' },
  { name: 'Annual', perYear: '1', note: 'Once a year' },
];

export const FINANCE_FORMULAS: readonly { name: string; formula: string }[] = [
  { name: 'Simple interest', formula: 'I = P × r × t' },
  { name: 'Compound interest', formula: 'A = P × (1 + r/n)^(n×t)' },
  { name: 'With contributions', formula: 'A = P(1+i)^k + C × ((1+i)^k − 1) / i' },
  { name: 'Effective APY', formula: 'APY = (1 + r/n)^n − 1' },
  { name: 'Loan payment', formula: 'M = P × i / (1 − (1+i)^(−k))' },
  { name: 'Gross margin', formula: 'Margin = (Price − Cost) / Price' },
  { name: 'Markup', formula: 'Markup = (Price − Cost) / Cost' },
  { name: 'Rule of 72', formula: 'Years to double ≈ 72 / rate %' },
];
