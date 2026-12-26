/**
 * Wad's saved data: its shape, key, and a sanitizer. Pure TypeScript with no React or
 * `@hp/shared` imports, so `node --test` can run it.
 */

/**
 * Wad's data lives in its own IndexedDB database (`wad_data`). This is the one object store that
 * holds the budget and plan together as a single document. Reset app data deletes the database.
 */
export const DATA_STORE = 'data';

/** The localStorage key older Wad versions saved to. Only the one-time move reads it. */
export const LEGACY_DATA_KEY = 'wad_data_v1';

/** The app's own data version, written into backups. Bump it when the shape changes. */
export const DATA_VERSION = 1;

/** Most rows a saved file can hold per list; far above real use. */
export const MAX_ROWS = 500;

/** Longest span the growth calculators draw. */
export const MAX_YEARS = 100;

export type Timeframe = 'hourly' | 'weekly' | 'biweekly' | 'monthly' | 'yearly';
export type DisplayTimeframe = Exclude<Timeframe, 'hourly'>;
export type ContribFreq = 'weekly' | 'biweekly' | 'monthly';
export type CompoundFreq = 'daily' | 'monthly' | 'annually';
export type PayoffMode = 'term' | 'payment';
export type TermUnit = 'months' | 'years';

export const TIMEFRAMES: readonly Timeframe[] = ['hourly', 'weekly', 'biweekly', 'monthly', 'yearly'];
export const DISPLAY_TIMEFRAMES: readonly DisplayTimeframe[] = ['weekly', 'biweekly', 'monthly', 'yearly'];

export const TIMEFRAME_LABELS: Record<Timeframe, string> = {
  hourly: 'Hourly',
  weekly: 'Weekly',
  biweekly: 'Bi-Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
};

/** Short form for "per ..." labels. */
export const PER_LABELS: Record<Timeframe, string> = {
  hourly: 'hour',
  weekly: 'week',
  biweekly: 'bi-week',
  monthly: 'month',
  yearly: 'year',
};

export const INCOME_CATEGORIES = [
  'Payroll',
  'Freelance',
  'Allowance',
  'Tips',
  'Dividend',
  'Pension',
  'Rental',
  'Benefits',
  'Other',
] as const;
export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];

/** Only these categories can be paid by the hour. */
export const HOURLY_INCOME_CATEGORIES: ReadonlySet<IncomeCategory> = new Set(['Payroll', 'Freelance']);

export const EXPENSE_TYPES = ['Bill', 'Subscription', 'Payment', 'Food', 'Gas', 'Entertainment', 'Other'] as const;

/** Characters allowed in a custom expense type. */
export const CUSTOM_TYPE_PATTERN = /^[a-zA-Z0-9\s\-'/.&]*$/;

export const NAME_MAX = 50;
export const TAX_NAME_MAX = 40;
export const TYPE_MAX = 30;
export const ID_MAX = 100;
export const DEFAULT_HOURS = 40;

export interface IncomeRow {
  id: string;
  name: string;
  category: IncomeCategory;
  amount: number;
  timeframe: Timeframe;
  hoursPerWeek: number;
}

export interface TaxRow {
  id: string;
  name: string;
  mode: 'dollar' | 'percent';
  value: number;
}

export interface ExpenseRow {
  id: string;
  name: string;
  type: string;
  amount: number;
}

export interface PlanState {
  savingsGoal: { goal: number; contribution: number; freq: ContribFreq; rate: number };
  compoundInterest: { principal: number; rate: number; compFreq: CompoundFreq; years: number };
  investmentReturn: { initial: number; monthly: number; rate: number; years: number; inflation: number };
  /** Loan & debt payoff: `term` is Fixed term (loans), `payment` is Monthly payment (credit cards). */
  payoff: { mode: PayoffMode; balance: number; apr: number; term: number; termUnit: TermUnit; extra: number; payment: number };
}

export interface AppData {
  timeframe: DisplayTimeframe;
  incomeRows: IncomeRow[];
  taxes: TaxRow[];
  expenses: ExpenseRow[];
  plan: PlanState;
}

export const DEFAULT_TAXES: readonly TaxRow[] = [
  { id: 'federal', name: 'Federal Income', mode: 'dollar', value: 0 },
  { id: 'state', name: 'State Income', mode: 'dollar', value: 0 },
  { id: 'social-security', name: 'Social Security', mode: 'dollar', value: 0 },
  { id: 'medicare', name: 'Medicare', mode: 'dollar', value: 0 },
];

export function newId(): string {
  return crypto.randomUUID();
}

export function newIncomeRow(): IncomeRow {
  return { id: newId(), name: '', category: 'Payroll', amount: 0, timeframe: 'monthly', hoursPerWeek: DEFAULT_HOURS };
}

export function emptyPlan(): PlanState {
  return {
    savingsGoal: { goal: 0, contribution: 0, freq: 'monthly', rate: 0 },
    compoundInterest: { principal: 0, rate: 0, compFreq: 'monthly', years: 0 },
    investmentReturn: { initial: 0, monthly: 0, rate: 0, years: 0, inflation: 0 },
    payoff: { mode: 'term', balance: 0, apr: 0, term: 0, termUnit: 'years', extra: 0, payment: 0 },
  };
}

/** A fresh, empty budget. Ids for the starter income row are made on demand. */
export function emptyData(): AppData {
  return {
    timeframe: 'monthly',
    incomeRows: [newIncomeRow()],
    taxes: DEFAULT_TAXES.map((t) => ({ ...t })),
    expenses: [],
    plan: emptyPlan(),
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonNeg(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
}

function nonNegInt(value: unknown, max = Number.MAX_SAFE_INTEGER): number {
  return Math.min(Math.floor(nonNeg(value)), max);
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function text(value: unknown, max: number): string | null {
  return typeof value === 'string' ? value.slice(0, max) : null;
}

function rebuildIncome(raw: unknown): IncomeRow | null {
  if (!isPlainObject(raw)) return null;
  const id = text(raw.id, ID_MAX);
  const name = text(raw.name, NAME_MAX);
  if (!id || name === null) return null;
  if (typeof raw.category !== 'string' || !(INCOME_CATEGORIES as readonly string[]).includes(raw.category)) return null;
  const category = raw.category as IncomeCategory;
  let timeframe = oneOf(raw.timeframe, TIMEFRAMES, 'monthly');
  if (timeframe === 'hourly' && !HOURLY_INCOME_CATEGORIES.has(category)) timeframe = 'monthly';
  return { id, name, category, amount: nonNeg(raw.amount), timeframe, hoursPerWeek: nonNeg(raw.hoursPerWeek) };
}

function rebuildTax(raw: unknown): TaxRow | null {
  if (!isPlainObject(raw)) return null;
  const id = text(raw.id, ID_MAX);
  const name = text(raw.name, TAX_NAME_MAX);
  if (!id || name === null) return null;
  return { id, name, mode: raw.mode === 'percent' ? 'percent' : 'dollar', value: nonNeg(raw.value) };
}

function rebuildExpense(raw: unknown): ExpenseRow | null {
  if (!isPlainObject(raw)) return null;
  const id = text(raw.id, ID_MAX);
  const name = text(raw.name, NAME_MAX);
  const type = text(raw.type, TYPE_MAX);
  if (!id || name === null || type === null) return null;
  return { id, name, type: type && CUSTOM_TYPE_PATTERN.test(type) ? type : 'Other', amount: nonNeg(raw.amount) };
}

function rebuildList<T>(raw: unknown, rebuild: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(raw)) return null;
  const out: T[] = [];
  for (const item of raw) {
    if (out.length >= MAX_ROWS) break;
    const row = rebuild(item);
    if (row) out.push(row);
  }
  return out;
}

export function sanitizePlan(raw: unknown): PlanState {
  const base = emptyPlan();
  if (!isPlainObject(raw)) return base;
  const sg = isPlainObject(raw.savingsGoal) ? raw.savingsGoal : {};
  const ci = isPlainObject(raw.compoundInterest) ? raw.compoundInterest : {};
  const ir = isPlainObject(raw.investmentReturn) ? raw.investmentReturn : {};
  // Older saves and backups have no payoff; they load with the empty payoff calculator.
  const po = isPlainObject(raw.payoff) ? raw.payoff : {};
  const termUnit = oneOf(po.termUnit, ['months', 'years'], base.payoff.termUnit);
  return {
    savingsGoal: {
      goal: nonNeg(sg.goal),
      contribution: nonNeg(sg.contribution),
      freq: oneOf(sg.freq, ['weekly', 'biweekly', 'monthly'], base.savingsGoal.freq),
      rate: nonNeg(sg.rate),
    },
    compoundInterest: {
      principal: nonNeg(ci.principal),
      rate: nonNeg(ci.rate),
      compFreq: oneOf(ci.compFreq, ['daily', 'monthly', 'annually'], base.compoundInterest.compFreq),
      years: nonNegInt(ci.years, MAX_YEARS),
    },
    investmentReturn: {
      initial: nonNeg(ir.initial),
      monthly: nonNeg(ir.monthly),
      rate: nonNeg(ir.rate),
      years: nonNegInt(ir.years, MAX_YEARS),
      // Older saves and backups have no inflation; they load as 0%.
      inflation: nonNeg(ir.inflation),
    },
    payoff: {
      mode: oneOf(po.mode, ['term', 'payment'], base.payoff.mode),
      balance: nonNeg(po.balance),
      apr: nonNeg(po.apr),
      term: nonNegInt(po.term, termUnit === 'years' ? MAX_YEARS : MAX_YEARS * 12),
      termUnit,
      extra: nonNeg(po.extra),
      payment: nonNeg(po.payment),
    },
  };
}

/**
 * Rebuilds data from known fields only, from anything untrusted (storage or an imported backup).
 * Never copies unknown fields across. Returns null if the input isn't usable.
 */
export function sanitizeData(raw: unknown): AppData | null {
  if (!isPlainObject(raw)) return null;
  const fallback = emptyData();
  return {
    timeframe: oneOf(raw.timeframe, DISPLAY_TIMEFRAMES, fallback.timeframe),
    incomeRows: rebuildList(raw.incomeRows, rebuildIncome) ?? fallback.incomeRows,
    taxes: rebuildList(raw.taxes, rebuildTax) ?? fallback.taxes,
    expenses: rebuildList(raw.expenses, rebuildExpense) ?? fallback.expenses,
    plan: sanitizePlan(raw.plan),
  };
}
