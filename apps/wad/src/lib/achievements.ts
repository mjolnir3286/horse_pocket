/**
 * Wad's achievements list and unlock rules (#125), for the shared achievements module (#49).
 * Pure TypeScript with no React or `@hp/shared` imports, so `node --test` can run it.
 */
import type { AppData, PlanState } from './data.ts';
import { totalExpenses, totalIncome, totalTaxes } from './money.ts';
import { expenseRowCounts, incomeRowCounts, tabBadgeCounts, taxRowCounts } from './tabs.ts';

export interface WadAchievementDef {
  id: WadAchievementId;
  name: string;
  /** Short hint, shown once the achievement is earned. */
  hint: string;
}

export type WadAchievementId = 'payday' | 'tax-time' | 'tracked' | 'future-planner' | 'in-the-black' | 'budget-boss';

/** The list Kale approved on #125. One gold trophy each; unearned ones stay secret. */
export const WAD_ACHIEVEMENTS: readonly WadAchievementDef[] = [
  { id: 'payday', name: 'Payday', hint: 'Entered your first income.' },
  { id: 'tax-time', name: 'Tax Time', hint: 'Entered your first tax.' },
  { id: 'tracked', name: 'Tracked', hint: 'Entered your first expense.' },
  { id: 'future-planner', name: 'Future Planner', hint: 'Filled in a Plan calculator.' },
  { id: 'in-the-black', name: 'In the Black', hint: 'Had money left after taxes and expenses.' },
  { id: 'budget-boss', name: 'Budget Boss', hint: 'Filled in 10 entries.' },
];

/** Entries needed for Budget Boss. */
export const BUDGET_BOSS_ENTRIES = 10;

/** Any number typed into one of the three Plan calculators. The frequency choices don't count. */
export function planFilledIn(plan: PlanState): boolean {
  const { savingsGoal: sg, compoundInterest: ci, investmentReturn: ir } = plan;
  return [sg.goal, sg.contribution, sg.rate, ci.principal, ci.rate, ci.years, ir.initial, ir.monthly, ir.rate, ir.years].some((v) => v > 0);
}

/** What is left: income minus taxes minus expenses, in the display period. */
export function netIncome(data: AppData): number {
  const income = totalIncome(data.incomeRows, data.timeframe);
  return income - totalTaxes(data.taxes, income) - totalExpenses(data.expenses);
}

/** Entries with a value across Income, Taxes and Expenses: the same count as the tab badges. */
export function filledEntries(data: AppData): number {
  const counts = tabBadgeCounts(data);
  return counts.income + counts.taxes + counts.expenses;
}

/** Which of Wad's achievements the data meets right now. Meeting one is not the same as earning it. */
export function metAchievements(data: AppData): Record<WadAchievementId, boolean> {
  return {
    payday: data.incomeRows.some(incomeRowCounts),
    'tax-time': data.taxes.some(taxRowCounts),
    tracked: data.expenses.some(expenseRowCounts),
    'future-planner': planFilledIn(data.plan),
    'in-the-black': netIncome(data) > 0,
    'budget-boss': filledEntries(data) >= BUDGET_BOSS_ENTRIES,
  };
}

/**
 * The achievements a change from `before` to `after` earns: those the new data meets but the old data
 * didn't. Data that is already loaded (startup, or no earlier data) earns nothing, so existing users
 * start fresh and nothing is awarded retroactively.
 */
export function earnedByChange(before: AppData | null, after: AppData): WadAchievementId[] {
  if (!before) return [];
  const was = metAchievements(before);
  const now = metAchievements(after);
  return WAD_ACHIEVEMENTS.map((d) => d.id).filter((id) => now[id] && !was[id]);
}
