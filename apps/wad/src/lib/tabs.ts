import type { AppData } from './data.ts';

/** How many entries are listed on each tab that has a badge (#175 item 2). Calculated amounts are not counted. */
export function tabBadgeCounts(data: Pick<AppData, 'incomeRows' | 'taxes' | 'expenses'>): { income: number; taxes: number; expenses: number } {
  return { income: data.incomeRows.length, taxes: data.taxes.length, expenses: data.expenses.length };
}
