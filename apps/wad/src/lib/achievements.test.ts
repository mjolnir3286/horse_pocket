import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
// By path: the package entry also loads React, which these Node tests don't need.
import { createAchievements, type AchievementsDatabase } from '../../../../packages/shared/published/0.29.2/src/core/achievements.ts';
import {
  ACHIEVEMENTS_CHECKED_BY_EDIT,
  BUDGET_BOSS_ENTRIES,
  WAD_ACHIEVEMENTS,
  achievementsForEdit,
  metAchievements,
  planFilledIn,
  type WadEditSection,
} from './achievements.ts';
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

/** A person editing `section` in the app, with the shared engine awarding each id once. */
function editor() {
  const meta = new Map<string, unknown>();
  const db: AchievementsDatabase = {
    async loadCollection() {
      return [];
    },
    async saveCollection() {
      return true;
    },
    async readMeta(key) {
      return meta.get(key);
    },
    async writeMeta(key, value) {
      meta.set(key, value);
      return true;
    },
  };
  const engine = createAchievements({ database: db, list: WAD_ACHIEVEMENTS });
  let data = emptyData();
  return {
    engine,
    load: async (saved: AppData) => {
      data = saved;
      await engine.load();
    },
    edit(section: WadEditSection, next: AppData) {
      data = next;
      for (const id of achievementsForEdit(section, next)) engine.earn(id);
    },
    importBackup(next: AppData) {
      data = next;
    },
    earned: () => Object.keys(engine.getState().earned).sort(),
    get data() {
      return data;
    },
  };
}

const tenEntries = () =>
  withData({ incomeRows: Array.from({ length: 6 }, () => income(500)), taxes: [tax(50)], expenses: Array.from({ length: 3 }, () => expense(5)) });

function everything(): AppData {
  const d = tenEntries();
  return { ...d, plan: { ...d.plan, savingsGoal: { ...d.plan.savingsGoal, goal: 1000 } } };
}

test('each edit checks its own achievement plus In the Black and Budget Boss; Plan checks Future Planner', () => {
  assert.deepEqual(ACHIEVEMENTS_CHECKED_BY_EDIT, {
    income: ['payday', 'in-the-black', 'budget-boss'],
    taxes: ['tax-time', 'in-the-black', 'budget-boss'],
    expenses: ['tracked', 'in-the-black', 'budget-boss'],
    plan: ['future-planner'],
  });
});

test('Payday: an income edit with an income value; blank and zero rows do not count', () => {
  assert.deepEqual(achievementsForEdit('income', withData({ incomeRows: [income(0), income(0)] })), []);
  assert.deepEqual(achievementsForEdit('income', withData({ incomeRows: [income(2500)] })), ['payday', 'in-the-black']);
});

test('Tax Time: a tax edit with a tax value, dollar or percent', () => {
  assert.deepEqual(achievementsForEdit('taxes', withData({ taxes: [tax(0), tax(120)] })), ['tax-time']);
  assert.deepEqual(achievementsForEdit('taxes', withData({ taxes: [tax(10, 'percent')] })), ['tax-time']);
});

test('Tracked: an expense edit with an expense value', () => {
  assert.deepEqual(achievementsForEdit('expenses', withData({ expenses: [expense(0)] })), []);
  assert.deepEqual(achievementsForEdit('expenses', withData({ expenses: [expense(45)] })), ['tracked']);
});

test('Future Planner: a Plan edit with any number typed into a calculator', () => {
  const plan = emptyData().plan;
  assert.equal(planFilledIn(plan), false);
  assert.equal(planFilledIn({ ...plan, savingsGoal: { ...plan.savingsGoal, freq: 'weekly' } }), false);
  assert.equal(planFilledIn({ ...plan, compoundInterest: { ...plan.compoundInterest, years: 5 } }), true);
  const after = withData({ plan: { ...plan, investmentReturn: { ...plan.investmentReturn, monthly: 100 } } });
  assert.deepEqual(achievementsForEdit('plan', after), ['future-planner']);
});

test('In the Black: money left after taxes and expenses, checked after a budget edit', () => {
  const even = withData({ incomeRows: [income(1000)], expenses: [expense(1000)] });
  const left = withData({ incomeRows: [income(1000)], expenses: [expense(400)] });
  const over = withData({ incomeRows: [income(1000)], expenses: [expense(1200)] });
  assert.equal(metAchievements(even)['in-the-black'], false);
  assert.deepEqual(achievementsForEdit('expenses', left), ['tracked', 'in-the-black']);
  assert.deepEqual(achievementsForEdit('expenses', over), ['tracked']);
  // Percent taxes count too: 100% of income leaves nothing.
  const allTax = withData({ incomeRows: [income(1000)], taxes: [tax(100, 'percent')] });
  assert.equal(metAchievements(allTax)['in-the-black'], false);
});

test('Budget Boss: 10 entries with a value across the three lists', () => {
  const nine = withData({ incomeRows: Array.from({ length: 5 }, () => income(10)), taxes: [tax(3)], expenses: Array.from({ length: 3 }, () => expense(5)) });
  const ten = withData({ ...nine, expenses: [...nine.expenses, expense(5)] });
  const tenWithBlank = withData({ ...nine, expenses: [...nine.expenses, expense(0)] });
  assert.deepEqual(achievementsForEdit('expenses', ten), ['tracked', 'in-the-black', 'budget-boss']);
  assert.deepEqual(achievementsForEdit('expenses', tenWithBlank), ['tracked', 'in-the-black']);
});

test('an existing budget that already qualifies earns on the next edit in that section (Kale)', async () => {
  const e = editor();
  await e.load(everything());
  assert.deepEqual(e.earned(), []);
  e.edit('income', { ...e.data, incomeRows: e.data.incomeRows.map((r, i) => (i === 0 ? { ...r, amount: 600 } : r)) });
  assert.deepEqual(e.earned(), ['budget-boss', 'in-the-black', 'payday']);
  e.edit('taxes', e.data);
  assert.deepEqual(e.earned(), ['budget-boss', 'in-the-black', 'payday', 'tax-time']);
  e.edit('plan', e.data);
  assert.deepEqual(e.earned(), ['budget-boss', 'future-planner', 'in-the-black', 'payday', 'tax-time']);
  e.edit('expenses', e.data);
  assert.equal(e.earned().length, 6);
});

test('an edit in another section does not earn a tab\'s own achievement', async () => {
  const e = editor();
  await e.load(everything());
  e.edit('plan', e.data);
  assert.deepEqual(e.earned(), ['future-planner']);
  e.edit('taxes', e.data);
  assert.ok(!e.earned().includes('payday'));
  assert.ok(!e.earned().includes('tracked'));
});

test('nothing is earned on load or on a backup import, even when the data meets everything', async () => {
  const e = editor();
  await e.load(everything());
  assert.ok(Object.values(metAchievements(e.data)).every(Boolean));
  assert.deepEqual(e.earned(), []);
  e.importBackup(everything());
  assert.deepEqual(e.earned(), []);
  // Wad's App: startup load and the import's apply don't call achievementsForEdit; only tab edits and rows
  // added from the + button do (the four views, plus one add per Income, Taxes and Expenses).
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.equal(app.match(/editSection\('/g)?.length, 7);
  assert.doesNotMatch(app, /importPending/);
  assert.match(app, /apply: \(\) => updateData\(next\)/);
  // The Per display selector only converts amounts, so it isn't a qualifying edit.
  assert.doesNotMatch(app, /editSection\('[a-z]+', \{ timeframe/);
});

test('each achievement is earned once: later edits that still qualify add nothing', async () => {
  const e = editor();
  await e.load(emptyData());
  e.edit('income', withData({ incomeRows: [income(100)] }));
  assert.deepEqual(e.earned(), ['in-the-black', 'payday']);
  e.edit('income', withData({ incomeRows: [income(100), income(50)] }));
  e.edit('income', withData({ incomeRows: [income(120), income(50)] }));
  assert.deepEqual(e.earned(), ['in-the-black', 'payday']);
});
