/**
 * Wad's AI-JSON import (#59): "Copy AI instructions" prompts for an account statement or a pay stub,
 * and a hardened parser for the JSON an AI returns. Pure TypeScript with no React or
 * `@hp/shared` imports, so `node --test` can run it.
 *
 * Nothing here is saved: the pasted JSON lives only in the Import sheet's state until it closes.
 */
import {
  CUSTOM_TYPE_PATTERN,
  DEFAULT_HOURS,
  EXPENSE_TYPES,
  HOURLY_INCOME_CATEGORIES,
  INCOME_CATEGORIES,
  MAX_ROWS,
  NAME_MAX,
  PER_LABELS,
  TAX_NAME_MAX,
  TYPE_MAX,
  type AppData,
  type DisplayTimeframe,
  type ExpenseRow,
  type IncomeCategory,
  type IncomeRow,
  type TaxRow,
  type Timeframe,
} from './data.ts';
import { convertValue } from './money.ts';

export const IMPORT_FORMAT = 'wad-import';
export const IMPORT_VERSION = 1;

/** Largest pasted or imported JSON the import reads (2 MB, far above any statement JSON). */
export const MAX_IMPORT_JSON_BYTES = 2 * 1024 * 1024;

/** Longest note kept from a flagged row. */
export const NOTE_MAX = 80;

export type ImportMode = 'statement' | 'paystub';
export type ImportSection = 'income' | 'taxes' | 'expenses';

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// ---------------------------------------------------------------------------
// Prompts
// ---------------------------------------------------------------------------

const PII_RULES = [
  'Privacy: remove all personal information from the JSON. Do not include personal names, account, card or routing numbers, Social Security numbers, addresses, phone numbers, email addresses, or employer, bank or account IDs anywhere in the output.',
  'Use short generic labels instead, such as "Primary Paycheck", "Electric Utility" or "Health Insurance".',
].join('\n');

const COMMON_RULES = [
  '- Reply with the JSON only: no explanation, and no markdown code fences.',
  '- timeframe must be one of: weekly, biweekly, monthly, yearly. Leave out any row with a zero or unreadable amount.',
  '- Amounts are plain numbers, with no currency symbols or thousands separators.',
].join('\n');

const CATEGORY_LIST = INCOME_CATEGORIES.join(', ');
const TYPE_LIST = EXPENSE_TYPES.join(', ');

export const STATEMENT_PROMPT = [
  'Turn the attached account statement into JSON for the Wad budget app, using exactly this format:',
  '',
  '{',
  `  "format": "${IMPORT_FORMAT}",`,
  `  "version": ${IMPORT_VERSION},`,
  '  "source": "statement",',
  '  "income": [',
  '    { "name": "Primary Paycheck", "category": "Payroll", "amount": 1850.00, "timeframe": "biweekly" }',
  '  ],',
  '  "expenses": [',
  '    { "name": "Electric Utility", "type": "Bill", "amount": 120.40, "timeframe": "monthly", "recurring": true },',
  '    { "name": "Streaming Service", "type": "Subscription", "amount": 15.99, "timeframe": "monthly", "recurring": true },',
  '    { "name": "Card Payment", "type": "Payment", "amount": 200.00, "timeframe": "monthly", "recurring": true, "flagged": true, "note": "Credit card payment" }',
  '  ]',
  '}',
  '',
  PII_RULES,
  '',
  'Rules:',
  '- "income": recurring deposits, such as paychecks or benefits. "category" must be one of: ' + CATEGORY_LIST + '. "amount" is the deposit amount for its timeframe.',
  '- "expenses": recurring bills, subscriptions and regular spending. "type" is one of: ' + TYPE_LIST + ', or a short custom type. "amount" is the amount for its timeframe; if timeframe is missing it counts as monthly.',
  '- Put likely recurring items first (regular bills, subscriptions, the same payee more than once). Set "recurring" to false for one-time purchases.',
  '- Set "flagged" to true, with a short "note", for credit card payments and transfers to or from my own accounts.',
  '- Leave out one-off transfers between my own accounts that are not spending, and leave out the "taxes" list.',
  COMMON_RULES,
].join('\n');

export const PAYSTUB_PROMPT = [
  'Turn the attached pay stub into JSON for the Wad budget app, using exactly this format:',
  '',
  '{',
  `  "format": "${IMPORT_FORMAT}",`,
  `  "version": ${IMPORT_VERSION},`,
  '  "source": "paystub",',
  '  "income": [',
  '    { "name": "Primary Paycheck", "category": "Payroll", "amount": 2400.00, "timeframe": "biweekly" }',
  '  ],',
  '  "taxes": [',
  '    { "name": "Federal Income", "mode": "dollar", "value": 310.00, "timeframe": "monthly" },',
  '    { "name": "Social Security", "mode": "percent", "value": 6.2 }',
  '  ],',
  '  "expenses": [',
  '    { "name": "Health Insurance", "type": "Bill", "amount": 180.00, "timeframe": "monthly", "recurring": true }',
  '  ]',
  '}',
  '',
  PII_RULES,
  '',
  'Rules:',
  '- "income": gross pay before taxes and deductions, one row per job. "category" must be one of: ' + CATEGORY_LIST + ' (usually Payroll). "amount" is the gross pay for its timeframe.',
  '- If I am paid by the hour, you may instead use "timeframe": "hourly" with the hourly rate as "amount" and "hoursPerWeek".',
  '- "taxes": taxes and withholdings, such as federal and state income tax, Social Security and Medicare. "mode" is "dollar" or "percent".',
  '- For a dollar tax, give "value" as a monthly amount with "timeframe": "monthly", or include the "timeframe" the amount is for (weekly, biweekly, monthly, yearly). For a percent tax, "value" is the percent of gross pay.',
  '- "expenses": recurring paycheck deductions, such as health insurance, retirement contributions or allotments, with the same timeframe rule as dollar taxes.',
  '- Leave out year-to-date totals, net pay and one-time adjustments.',
  COMMON_RULES,
].join('\n');

export function aiPrompt(mode: ImportMode): string {
  return mode === 'paystub' ? PAYSTUB_PROMPT : STATEMENT_PROMPT;
}

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

export interface ImportIncome {
  key: string;
  name: string;
  category: IncomeCategory;
  amount: number;
  timeframe: Timeframe;
  hoursPerWeek: number;
}

export interface ImportTax {
  key: string;
  name: string;
  mode: 'dollar' | 'percent';
  /** Dollar taxes are already converted to the display period. */
  value: number;
}

export interface ImportExpense {
  key: string;
  name: string;
  type: string;
  /** Already converted to the display period. */
  amount: number;
  recurring: boolean;
  flagged: boolean;
  note: string;
}

export interface ParsedImport {
  income: ImportIncome[];
  taxes: ImportTax[];
  expenses: ImportExpense[];
  /** Rows dropped because they were invalid. */
  skipped: number;
  /** Valid rows dropped because a list was already at MAX_ROWS. */
  overLimit: number;
}

export type ParseResult = { ok: true; result: ParsedImport } | { ok: false; error: string };

const fail = (reason: string): ParseResult => ({ ok: false, error: `Couldn't read that JSON. ${reason}` });

/** Removes whitespace and one surrounding markdown code fence (```json ... ```). */
export function stripCodeFences(text: string): string {
  let out = text.replace(/^\uFEFF/, '').trim();
  const fence = /^```[a-zA-Z0-9_-]*[ \t]*\r?\n?([\s\S]*?)\r?\n?```$/;
  const match = fence.exec(out);
  if (match) out = match[1].trim();
  return out;
}

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

function hasUnsafeKey(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasUnsafeKey);
  if (typeof value !== 'object' || value === null) return false;
  for (const key of Object.getOwnPropertyNames(value)) {
    if (UNSAFE_KEYS.has(key)) return true;
    if (hasUnsafeKey((value as Record<string, unknown>)[key])) return true;
  }
  return false;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A positive finite number, or a numeric string like "12.50". Anything else is null. */
function positiveNumber(value: unknown): number | null {
  let n: number;
  if (typeof value === 'number') n = value;
  else if (typeof value === 'string' && /^\s*\d+(\.\d+)?\s*$/.test(value)) n = Number.parseFloat(value);
  else return null;
  return Number.isFinite(n) && n > 0 && n <= 1e12 ? n : null;
}

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  // Drop control characters, collapse whitespace, then trim to the limit.
  const cleaned = value.replace(/\p{Cc}/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim();
  return cleaned ? cleaned : null;
}

function lower(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase().replace(/[\s_-]+/g, '') : '';
}

function incomeCategory(value: unknown): IncomeCategory {
  const want = lower(value);
  return INCOME_CATEGORIES.find((c) => c.toLowerCase() === want) ?? 'Other';
}

function expenseType(value: unknown): string {
  if (typeof value !== 'string') return 'Other';
  const want = lower(value);
  const known = EXPENSE_TYPES.find((t) => t.toLowerCase() === want);
  if (known) return known;
  const cleaned = cleanText(value, TYPE_MAX);
  return cleaned && CUSTOM_TYPE_PATTERN.test(cleaned) ? cleaned : 'Other';
}

const TIMEFRAME_ALIASES: Record<string, Timeframe> = {
  hourly: 'hourly',
  hour: 'hourly',
  weekly: 'weekly',
  week: 'weekly',
  biweekly: 'biweekly',
  fortnightly: 'biweekly',
  monthly: 'monthly',
  month: 'monthly',
  yearly: 'yearly',
  annual: 'yearly',
  annually: 'yearly',
  year: 'yearly',
};

/** Reads a timeframe; missing means monthly. Returns null for an unknown one. */
function timeframe(value: unknown, allowHourly: boolean): Timeframe | null {
  if (value === undefined || value === null || value === '') return 'monthly';
  const found = TIMEFRAME_ALIASES[lower(value)];
  if (!found) return null;
  if (found === 'hourly' && !allowHourly) return null;
  return found;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function buildIncome(raw: unknown, index: number): ImportIncome | null {
  if (!isPlainObject(raw)) return null;
  const name = cleanText(raw.name, NAME_MAX);
  const amount = positiveNumber(raw.amount);
  if (!name || amount === null) return null;
  const category = incomeCategory(raw.category);
  let tf = timeframe(raw.timeframe, true);
  if (tf === null) return null;
  if (tf === 'hourly' && !HOURLY_INCOME_CATEGORIES.has(category)) tf = 'monthly';
  let hoursPerWeek = DEFAULT_HOURS;
  if (tf === 'hourly' && raw.hoursPerWeek !== undefined) {
    const hours = positiveNumber(raw.hoursPerWeek);
    if (hours === null || hours > 168) return null;
    hoursPerWeek = hours;
  }
  return { key: `income-${index}`, name, category, amount, timeframe: tf, hoursPerWeek };
}

function buildTax(raw: unknown, index: number, display: DisplayTimeframe): ImportTax | null {
  if (!isPlainObject(raw)) return null;
  const name = cleanText(raw.name, TAX_NAME_MAX);
  const value = positiveNumber(raw.value);
  if (!name || value === null) return null;
  const modeText = lower(raw.mode);
  let mode: 'dollar' | 'percent';
  if (modeText === '' || modeText === 'dollar' || modeText === 'dollars' || modeText === '$') mode = 'dollar';
  else if (modeText === 'percent' || modeText === '%') mode = 'percent';
  else return null;
  if (mode === 'percent') {
    if (value > 100) return null;
    return { key: `taxes-${index}`, name, mode, value };
  }
  const tf = timeframe(raw.timeframe, false);
  if (tf === null) return null;
  return { key: `taxes-${index}`, name, mode, value: convertValue(value, tf, display) };
}

function buildExpense(raw: unknown, index: number, display: DisplayTimeframe): ImportExpense | null {
  if (!isPlainObject(raw)) return null;
  const name = cleanText(raw.name, NAME_MAX);
  const amount = positiveNumber(raw.amount);
  if (!name || amount === null) return null;
  const tf = timeframe(raw.timeframe, false);
  if (tf === null) return null;
  return {
    key: `expenses-${index}`,
    name,
    type: expenseType(raw.type),
    amount: convertValue(amount, tf, display),
    recurring: bool(raw.recurring, true),
    flagged: raw.flagged === true,
    note: cleanText(raw.note, NOTE_MAX) ?? '',
  };
}

/**
 * Parses pasted or imported AI JSON into review rows, converted to `display` (Wad's current period).
 * Expenses are ordered: likely recurring first, then one-time, with flagged transfers and card payments last.
 */
export function parseImportJson(text: string, display: DisplayTimeframe): ParseResult {
  if (byteLength(text) > MAX_IMPORT_JSON_BYTES) return fail('It is too large.');
  const cleaned = stripCodeFences(text);
  if (!cleaned) return fail('Nothing was pasted.');
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return fail("It isn't valid JSON.");
  }
  if (hasUnsafeKey(parsed)) return fail('It has keys Wad does not allow.');
  if (!isPlainObject(parsed)) return fail('It should be a JSON object.');
  if (parsed.format !== IMPORT_FORMAT) return fail('It is not a Wad import.');
  if (parsed.version !== IMPORT_VERSION) {
    return typeof parsed.version === 'number' && parsed.version > IMPORT_VERSION
      ? fail('It is from a newer Wad.')
      : fail('Its version is missing or not supported.');
  }

  let skipped = 0;
  let overLimit = 0;
  const read = <T>(section: ImportSection, build: (raw: unknown, index: number) => T | null): T[] => {
    const list = parsed[section];
    if (list === undefined || list === null) return [];
    if (!Array.isArray(list)) {
      skipped += 1;
      return [];
    }
    const out: T[] = [];
    list.forEach((raw, index) => {
      const row = build(raw, index);
      if (!row) skipped += 1;
      else if (out.length >= MAX_ROWS) overLimit += 1;
      else out.push(row);
    });
    return out;
  };

  const income = read('income', buildIncome);
  const taxRows = read('taxes', (raw, index) => buildTax(raw, index, display));
  const expenses = read('expenses', (raw, index) => buildExpense(raw, index, display));
  const rank = (e: ImportExpense) => (e.flagged ? 2 : e.recurring ? 0 : 1);
  const sortedExpenses = expenses.map((e, i) => ({ e, i })).sort((a, b) => rank(a.e) - rank(b.e) || a.i - b.i).map((x) => x.e);

  if (income.length + taxRows.length + sortedExpenses.length === 0) return fail('It has no usable rows.');
  return { ok: true, result: { income, taxes: taxRows, expenses: sortedExpenses, skipped, overLimit } };
}

// ---------------------------------------------------------------------------
// Review and merge
// ---------------------------------------------------------------------------

export type MatchChoice = 'skip' | 'update' | 'add';

export interface ReviewMatch {
  id: string;
  /** Existing amount as stored, and its label for the badge. */
  label: string;
  identical: boolean;
}

export interface ReviewRow {
  key: string;
  section: ImportSection;
  name: string;
  /** Short description shown under the name, e.g. "Bill · $120.40". */
  detail: string;
  flagged: boolean;
  note: string;
  match: ReviewMatch | null;
}

export function nameKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

const cents = (n: number) => Math.round(n * 100);

function money(n: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

function findByName<T extends { name: string }>(rows: readonly T[], name: string): T | undefined {
  const key = nameKey(name);
  // Blank starter rows never count as a match.
  return rows.find((row) => row.name.trim() !== '' && nameKey(row.name) === key);
}

/** Finds rows that match existing entries by name (case-insensitive, trimmed). */
export function buildReview(parsed: ParsedImport, data: AppData, format: (n: number) => string = money): ReviewRow[] {
  const rows: ReviewRow[] = [];
  for (const row of parsed.income) {
    const existing = findByName(data.incomeRows, row.name);
    rows.push({
      key: row.key,
      section: 'income',
      name: row.name,
      detail: `${row.category} · ${format(row.amount)} / ${PER_LABELS[row.timeframe]}`,
      flagged: false,
      note: '',
      match: existing
        ? {
            id: existing.id,
            label: format(existing.amount),
            identical:
              existing.timeframe === row.timeframe &&
              cents(existing.amount) === cents(row.amount) &&
              (row.timeframe !== 'hourly' || existing.hoursPerWeek === row.hoursPerWeek),
          }
        : null,
    });
  }
  for (const row of parsed.taxes) {
    const existing = findByName(data.taxes, row.name);
    rows.push({
      key: row.key,
      section: 'taxes',
      name: row.name,
      detail: row.mode === 'percent' ? `${row.value}% of income` : format(row.value),
      flagged: false,
      note: '',
      match: existing
        ? {
            id: existing.id,
            label: existing.mode === 'percent' ? `${existing.value}%` : format(existing.value),
            identical: existing.mode === row.mode && cents(existing.value) === cents(row.value),
          }
        : null,
    });
  }
  for (const row of parsed.expenses) {
    const existing = findByName(data.expenses, row.name);
    rows.push({
      key: row.key,
      section: 'expenses',
      name: row.name,
      detail: `${row.type} · ${format(row.amount)}`,
      flagged: row.flagged,
      note: row.note,
      match: existing ? { id: existing.id, label: format(existing.amount), identical: cents(existing.amount) === cents(row.amount) } : null,
    });
  }
  return rows;
}

export type ReviewState =
  | { kind: 'match'; choice: MatchChoice }
  | { kind: 'new'; add: boolean };

/** Matches start on Skip, so nothing existing changes unless picked. New rows start added, except flagged ones. */
export function defaultReviewState(row: ReviewRow): ReviewState {
  if (row.match) return { kind: 'match', choice: 'skip' };
  return { kind: 'new', add: !row.flagged };
}

export function countSelected(rows: readonly ReviewRow[], states: Readonly<Record<string, ReviewState>>): number {
  return rows.filter((row) => {
    const state = states[row.key] ?? defaultReviewState(row);
    return state.kind === 'match' ? state.choice !== 'skip' : state.add;
  }).length;
}

export interface MergeOutcome {
  changes: Partial<AppData>;
  added: number;
  updated: number;
  /** Selected rows left out because their list was already at MAX_ROWS. */
  dropped: number;
}

/**
 * Applies the chosen review rows to the current data. Strictly additive: rows not chosen, and
 * sections missing from the import, are left exactly as they are. Only the lists that change are returned.
 */
export function applyImport(
  data: AppData,
  parsed: ParsedImport,
  review: readonly ReviewRow[],
  states: Readonly<Record<string, ReviewState>>,
  makeId: () => string
): MergeOutcome {
  const byKey = new Map(review.map((row) => [row.key, row]));
  let added = 0;
  let updated = 0;
  let dropped = 0;

  const merge = <E extends { id: string }, I extends { key: string }>(
    existing: readonly E[],
    items: readonly I[],
    toNew: (item: I, id: string) => E,
    toUpdated: (current: E, item: I) => E
  ): E[] | null => {
    const out = existing.map((row) => ({ ...row }));
    let changed = false;
    for (const item of items) {
      const row = byKey.get(item.key);
      if (!row) continue;
      const state = states[row.key] ?? defaultReviewState(row);
      if (state.kind === 'new') {
        if (!state.add) continue;
        if (out.length >= MAX_ROWS) {
          dropped += 1;
          continue;
        }
        out.push(toNew(item, makeId()));
        added += 1;
        changed = true;
      } else if (state.choice === 'add') {
        if (out.length >= MAX_ROWS) {
          dropped += 1;
          continue;
        }
        out.push(toNew(item, makeId()));
        added += 1;
        changed = true;
      } else if (state.choice === 'update' && row.match) {
        const index = out.findIndex((r) => r.id === row.match?.id);
        if (index < 0) {
          // The matched row is gone (for example deleted in another tab): add it instead.
          if (out.length >= MAX_ROWS) {
            dropped += 1;
            continue;
          }
          out.push(toNew(item, makeId()));
          added += 1;
        } else {
          out[index] = toUpdated(out[index], item);
          updated += 1;
        }
        changed = true;
      }
    }
    return changed ? out : null;
  };

  const incomeRows = merge<IncomeRow, ImportIncome>(
    data.incomeRows,
    parsed.income,
    (item, id) => ({ id, name: item.name, category: item.category, amount: item.amount, timeframe: item.timeframe, hoursPerWeek: item.hoursPerWeek }),
    (current, item) => ({ ...current, category: item.category, amount: item.amount, timeframe: item.timeframe, hoursPerWeek: item.hoursPerWeek })
  );
  const taxes = merge<TaxRow, ImportTax>(
    data.taxes,
    parsed.taxes,
    (item, id) => ({ id, name: item.name, mode: item.mode, value: item.value }),
    (current, item) => ({ ...current, mode: item.mode, value: item.value })
  );
  const expenses = merge<ExpenseRow, ImportExpense>(
    data.expenses,
    parsed.expenses,
    (item, id) => ({ id, name: item.name, type: item.type, amount: item.amount }),
    (current, item) => ({ ...current, type: item.type, amount: item.amount })
  );

  const changes: Partial<AppData> = {};
  if (incomeRows) changes.incomeRows = incomeRows;
  if (taxes) changes.taxes = taxes;
  if (expenses) changes.expenses = expenses;
  return { changes, added, updated, dropped };
}
