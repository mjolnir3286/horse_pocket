import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyData, newIncomeRow, type ExpenseRow, type TaxRow } from './data.ts';
import { tabBadgeCounts } from './tabs.ts';

const income = (amount: number) => ({ ...newIncomeRow(), amount });
const tax = (value: number, mode: TaxRow['mode'] = 'dollar'): TaxRow => ({ id: 't', name: '', mode, value });
const expense = (amount: number): ExpenseRow => ({ id: 'e', name: '', type: 'Bill', amount });

test('a fresh starter budget shows no badges: its starter rows have no values', () => {
  const data = emptyData();
  assert.equal(data.incomeRows.length, 1);
  assert.equal(data.taxes.length, 4);
  assert.equal(data.expenses.length, 0);
  assert.deepEqual(tabBadgeCounts(data), { income: 0, taxes: 0, expenses: 0 });
});

test('blank and zero rows do not count', () => {
  assert.deepEqual(tabBadgeCounts({ incomeRows: [income(0), income(0)], taxes: [tax(0), tax(0, 'percent')], expenses: [expense(0)] }), { income: 0, taxes: 0, expenses: 0 });
});

test('rows with a nonzero value count', () => {
  assert.deepEqual(tabBadgeCounts({ incomeRows: [income(100)], taxes: [tax(5), tax(2, 'percent')], expenses: [expense(9)] }), { income: 1, taxes: 2, expenses: 1 });
});

test('a mix counts only the rows with a value', () => {
  assert.deepEqual(
    tabBadgeCounts({
      incomeRows: [income(0), income(50), income(0), income(1)],
      taxes: [tax(0), tax(10), tax(0, 'percent'), tax(3, 'percent')],
      expenses: [expense(0), expense(4), expense(0)],
    }),
    { income: 2, taxes: 2, expenses: 1 }
  );
});

test('a starter row counts once it has a value', () => {
  const data = emptyData();
  data.incomeRows[0] = { ...data.incomeRows[0], amount: 20 };
  data.taxes[0] = { ...data.taxes[0], value: 3 };
  assert.deepEqual(tabBadgeCounts(data), { income: 1, taxes: 1, expenses: 0 });
});
