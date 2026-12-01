import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ExpenseRow, IncomeRow, TaxRow } from './data.ts';
import { convertDisplayPeriod, convertValue, totalExpenses, totalIncome, totalTaxes } from './money.ts';

const row = (over: Partial<IncomeRow>): IncomeRow => ({
  id: 'i',
  name: '',
  category: 'Payroll',
  amount: 0,
  timeframe: 'monthly',
  hoursPerWeek: 40,
  ...over,
});

test('convertValue converts between timeframes and rounds to cents', () => {
  assert.equal(convertValue(1200, 'monthly', 'yearly'), 14400);
  assert.equal(convertValue(100, 'weekly', 'biweekly'), 200);
  assert.equal(convertValue(100, 'yearly', 'monthly'), 8.33);
  assert.equal(convertValue(5, 'monthly', 'monthly'), 5);
  assert.equal(convertValue(20, 'hourly', 'weekly', 40), 800);
  assert.equal(convertValue(20, 'hourly', 'weekly', 0), 20);
});

test('totalIncome converts each row and treats hourly as hours per week times the rate', () => {
  const rows = [row({ amount: 1000, timeframe: 'monthly' }), row({ amount: 25, timeframe: 'hourly', hoursPerWeek: 20 })];
  assert.equal(totalIncome(rows, 'monthly'), 1000 + 2166.67);
  assert.equal(totalIncome(rows, 'weekly'), 230.77 + 500);
});

test('percent taxes use total income, dollar taxes are as entered', () => {
  const taxes: TaxRow[] = [
    { id: 'a', name: 'A', mode: 'percent', value: 10 },
    { id: 'b', name: 'B', mode: 'dollar', value: 50 },
  ];
  assert.equal(totalTaxes(taxes, 2000), 250);
});

test('expenses add up as positive amounts', () => {
  const e: ExpenseRow[] = [
    { id: 'a', name: '', type: 'Bill', amount: 10 },
    { id: 'b', name: '', type: 'Bill', amount: -5 },
  ];
  assert.equal(totalExpenses(e), 15);
});

test('changing the display period converts dollar taxes and expenses but not percent taxes', () => {
  const taxes: TaxRow[] = [
    { id: 'a', name: 'A', mode: 'percent', value: 10 },
    { id: 'b', name: 'B', mode: 'dollar', value: 100 },
  ];
  const expenses: ExpenseRow[] = [{ id: 'c', name: '', type: 'Bill', amount: 100 }];
  const out = convertDisplayPeriod(taxes, expenses, 'monthly', 'yearly');
  assert.equal(out.taxes[0].value, 10);
  assert.equal(out.taxes[1].value, 1200);
  assert.equal(out.expenses[0].amount, 1200);
});
