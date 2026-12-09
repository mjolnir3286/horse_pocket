import type { AppData, ExpenseRow, IncomeRow, TaxRow } from './data.ts';

/** A row counts for its tab badge only when it has a value that changes the total: blank or zero rows don't (Kale, #209). */
export const incomeRowCounts = (row: IncomeRow): boolean => row.amount > 0;
export const taxRowCounts = (row: TaxRow): boolean => row.value > 0;
export const expenseRowCounts = (row: ExpenseRow): boolean => row.amount > 0;

/** How many entries with a value are listed on each tab that has a badge (#175 item 2, #209). */
export function tabBadgeCounts(data: Pick<AppData, 'incomeRows' | 'taxes' | 'expenses'>): { income: number; taxes: number; expenses: number } {
  return {
    income: data.incomeRows.filter(incomeRowCounts).length,
    taxes: data.taxes.filter(taxRowCounts).length,
    expenses: data.expenses.filter(expenseRowCounts).length,
  };
}
