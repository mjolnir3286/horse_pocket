/** Budget math. Pure TypeScript so `node --test` can run it. */
import type { DisplayTimeframe, ExpenseRow, IncomeRow, TaxRow, Timeframe } from './data.ts';

/** Periods per year. An hourly rate needs the hours worked per week. */
export function periodsPerYear(timeframe: Timeframe, hoursPerWeek: number): number {
  switch (timeframe) {
    case 'hourly':
      return hoursPerWeek * 52;
    case 'weekly':
      return 52;
    case 'biweekly':
      return 26;
    case 'monthly':
      return 12;
    case 'yearly':
      return 1;
  }
}

/** Converts an amount between timeframes, rounded to cents. */
export function convertValue(value: number, from: Timeframe, to: Timeframe, hoursPerWeek = 0): number {
  if (from === to) return value;
  const fromPeriods = periodsPerYear(from, hoursPerWeek);
  const toPeriods = periodsPerYear(to, hoursPerWeek);
  if (!fromPeriods || !toPeriods) return value;
  return Number.parseFloat(((value * fromPeriods) / toPeriods).toFixed(2));
}

/** Reads a number box: blank or invalid becomes 0, and the result is kept within [0, max]. */
export function parseNumber(value: string, max = Number.MAX_SAFE_INTEGER): number {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : 0;
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/** One income row as an amount per display period. An hourly row is hours per week times the rate. */
export function incomeInPeriod(row: IncomeRow, display: DisplayTimeframe): number {
  if (row.timeframe === 'hourly') return convertValue(row.amount * row.hoursPerWeek, 'weekly', display);
  return convertValue(row.amount, row.timeframe, display);
}

export function totalIncome(rows: readonly IncomeRow[], display: DisplayTimeframe): number {
  return rows.reduce((sum, row) => sum + incomeInPeriod(row, display), 0);
}

/** Percent taxes are a share of total income. */
export function taxAmount(tax: TaxRow, income: number): number {
  return tax.mode === 'percent' ? (income * tax.value) / 100 : tax.value;
}

export function totalTaxes(taxes: readonly TaxRow[], income: number): number {
  return taxes.reduce((sum, tax) => sum + taxAmount(tax, income), 0);
}

export function totalExpenses(expenses: readonly ExpenseRow[]): number {
  return expenses.reduce((sum, e) => sum + Math.abs(e.amount), 0);
}

/** Income rows keep their own schedule. Dollar taxes and expenses follow the display period. */
export function convertDisplayPeriod(
  taxes: readonly TaxRow[],
  expenses: readonly ExpenseRow[],
  from: DisplayTimeframe,
  to: DisplayTimeframe
): { taxes: TaxRow[]; expenses: ExpenseRow[] } {
  return {
    taxes: taxes.map((t) => (t.mode === 'dollar' ? { ...t, value: convertValue(t.value, from, to) } : { ...t })),
    expenses: expenses.map((e) => ({ ...e, amount: convertValue(e.amount, from, to) })),
  };
}
