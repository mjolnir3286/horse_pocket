import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyData } from './data.ts';
import { tabBadgeCounts } from './tabs.ts';

test('badges count the listed rows, so an empty list counts zero and its badge is hidden', () => {
  assert.deepEqual(tabBadgeCounts({ incomeRows: [], taxes: [], expenses: [] }), { income: 0, taxes: 0, expenses: 0 });
});

test('badges count entries, not amounts', () => {
  const data = emptyData();
  const counts = tabBadgeCounts({ incomeRows: data.incomeRows, taxes: data.taxes, expenses: data.expenses });
  assert.equal(counts.income, data.incomeRows.length);
  assert.equal(counts.taxes, data.taxes.length);
  assert.equal(counts.expenses, data.expenses.length);
  const more = tabBadgeCounts({ incomeRows: [...data.incomeRows, ...data.incomeRows], taxes: [], expenses: data.expenses });
  assert.equal(more.income, data.incomeRows.length * 2);
});
