import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUDGET_BOSS_ENTRIES, WAD_ACHIEVEMENTS, earnedByChange, metAchievements, planFilledIn } from './achievements.ts';
import { emptyData, newIncomeRow, type AppData, type ExpenseRow, type TaxRow } from './data.ts';

const income = (amount: number) => ({ ...newIncomeRow(), amount });
const tax = (value: number, mode: TaxRow['mode'] = 'dollar'): TaxRow => ({ id: `t${value}${mode}`, name: '', mode, value });
const expense = (amount: number): ExpenseRow => ({ id: `e${amount}`, name: '', type: 'Bill', amount });

function withData(changes: Partial<AppData>): AppData {
  return { ...emptyData(), ...changes };
}

test('the list is the six achievements Kale approved on #125, with unique ids', () => {
  assert.deepEqual(
    WAD_ACHIEVEMENTS.map((d) => d.name),
    ['Payday', 'Tax Time', 'Tracked', 'Future Planner', 'In the Black', 'Budget Boss']
  );
  assert.equal(new Set(WAD_ACHIEVEMENTS.map((d) => d.id)).size, 6);
  assert.equal(BUDGET_BOSS_ENTRIES, 10);
});

test('a fresh starter budget meets nothing: blank and zero starter rows do not count', () => {
  assert.deepEqual(Object.values(metAchievements(emptyData())), [false, false, false, false, false, false]);
});

test('Payday: the first income with a value', () => {
  const blank = withData({ incomeRows: [income(0)] });
  assert.deepEqual(earnedByChange(blank, withData({ incomeRows: [income(0), income(0)] })), []);
  assert.deepEqual(earnedByChange(blank, withData({ incomeRows: [income(2500)] })), ['payday', 'in-the-black']);
});

test('Tax Time: the first tax with a value, dollar or percent', () => {
  const before = emptyData();
  assert.deepEqual(earnedByChange(before, withData({ taxes: [tax(0), tax(120)] })), ['tax-time']);
  assert.deepEqual(earnedByChange(before, withData({ taxes: [tax(10, 'percent')] })), ['tax-time']);
});

test('Tracked: the first expense with a value', () => {
  assert.deepEqual(earnedByChange(emptyData(), withData({ expenses: [expense(0)] })), []);
  assert.deepEqual(earnedByChange(emptyData(), withData({ expenses: [expense(45)] })), ['tracked']);
});

test('Future Planner: any number typed into a Plan calculator', () => {
  const plan = emptyData().plan;
  assert.equal(planFilledIn(plan), false);
  assert.equal(planFilledIn({ ...plan, savingsGoal: { ...plan.savingsGoal, freq: 'weekly' } }), false);
  assert.equal(planFilledIn({ ...plan, compoundInterest: { ...plan.compoundInterest, years: 5 } }), true);
  const after = withData({ plan: { ...plan, investmentReturn: { ...plan.investmentReturn, monthly: 100 } } });
  assert.deepEqual(earnedByChange(emptyData(), after), ['future-planner']);
});

test('In the Black: money left after taxes and expenses', () => {
  const even = withData({ incomeRows: [income(1000)], expenses: [expense(1000)] });
  const left = withData({ incomeRows: [income(1000)], expenses: [expense(400)] });
  const over = withData({ incomeRows: [income(1000)], expenses: [expense(1200)] });
  assert.equal(metAchievements(even)['in-the-black'], false);
  assert.equal(metAchievements(left)['in-the-black'], true);
  assert.deepEqual(earnedByChange(over, left), ['in-the-black']);
  // Percent taxes count too: 100% of income leaves nothing.
  const allTax = withData({ incomeRows: [income(1000)], taxes: [tax(100, 'percent')] });
  assert.equal(metAchievements(allTax)['in-the-black'], false);
});

test('Budget Boss: 10 entries with a value across the three lists', () => {
  const nine = withData({ incomeRows: Array.from({ length: 5 }, () => income(10)), taxes: [tax(3)], expenses: Array.from({ length: 3 }, () => expense(5)) });
  const ten = withData({ ...nine, expenses: [...nine.expenses, expense(5)] });
  const tenWithBlanks = withData({ ...nine, expenses: [...nine.expenses, expense(0), expense(5)] });
  assert.deepEqual(earnedByChange(nine, ten), ['budget-boss']);
  assert.deepEqual(earnedByChange(nine, tenWithBlanks), ['budget-boss']);
  assert.equal(metAchievements(withData({ ...nine, expenses: [...nine.expenses, expense(0)] }))['budget-boss'], false);
});

test('each trigger fires once: a later change that still meets it earns nothing more', () => {
  const first = withData({ incomeRows: [income(100)] });
  const second = withData({ incomeRows: [income(100), income(50)] });
  const edited = withData({ incomeRows: [income(120), income(50)] });
  assert.deepEqual(earnedByChange(emptyData(), first), ['payday', 'in-the-black']);
  assert.deepEqual(earnedByChange(first, second), []);
  assert.deepEqual(earnedByChange(second, edited), []);
});

test('nothing is awarded retroactively: data loaded at startup earns nothing, even if it meets everything', () => {
  const loaded = withData({
    incomeRows: Array.from({ length: 6 }, () => income(500)),
    taxes: [tax(50)],
    expenses: Array.from({ length: 3 }, () => expense(5)),
  });
  const plan = loaded.plan;
  const full = { ...loaded, plan: { ...plan, savingsGoal: { ...plan.savingsGoal, goal: 1000 } } };
  assert.ok(Object.values(metAchievements(full)).every(Boolean));
  assert.deepEqual(earnedByChange(null, full), []);
  // A later change that doesn't newly meet anything earns nothing either.
  assert.deepEqual(earnedByChange(full, { ...full, incomeRows: [...full.incomeRows, income(1)] }), []);
});
