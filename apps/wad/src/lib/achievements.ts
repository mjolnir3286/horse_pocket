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
  return [sg.goal, sg.contribution, sg.rate, ci.principal, ci.rate, ci.years, ir.initial, ir.monthly, ir.rate, ir.years, ir.inflation].some((v) => v > 0);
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

/** The part of the budget a person just edited. */
export type WadEditSection = 'income' | 'taxes' | 'expenses' | 'plan';

/**
 * Which achievements each edit checks (Kale, #125): an edit on a budget tab checks that tab's own
 * achievement plus In the Black and Budget Boss, which depend on the whole budget. Plan checks its own.
 */
export const ACHIEVEMENTS_CHECKED_BY_EDIT: Record<WadEditSection, readonly WadAchievementId[]> = {
  income: ['payday', 'in-the-black', 'budget-boss'],
  taxes: ['tax-time', 'in-the-black', 'budget-boss'],
  expenses: ['tracked', 'in-the-black', 'budget-boss'],
  plan: ['future-planner'],
};

/**
 * The achievements an edit in `section` earns, judged on the data as it is after the edit. It is earned on
 * the person's next qualifying edit whenever its condition holds, even if the data already met it before
 * (Kale, #125), so existing users aren't locked out. Only edits the person makes go through here: data
 * loaded at startup and backup imports never call it. The shared engine awards each id once.
 */
export function achievementsForEdit(section: WadEditSection, after: AppData): WadAchievementId[] {
  const met = metAchievements(after);
  return ACHIEVEMENTS_CHECKED_BY_EDIT[section].filter((id) => met[id]);
}
