import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { emptyPlan } from './data.ts';
import { captureRow, restoreCalculator, restoreRowAt } from './undo.ts';

const ids = (rows: readonly { id: string }[]) => rows.map((r) => r.id).join('');

test('Undo puts a deleted income, tax, or expense row back where it was', () => {
  const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const deleted = captureRow(rows, 'b')!;
  assert.equal(ids(restoreRowAt(rows.filter((r) => r.id !== 'b'), deleted.item, deleted.index)), 'abc');
  const last = captureRow(rows, 'c')!;
  assert.equal(ids(restoreRowAt([{ id: 'a' }], last.item, last.index)), 'ac');
  assert.equal(ids(restoreRowAt(rows, deleted.item, deleted.index)), 'abc');
  assert.equal(captureRow(rows, 'nope'), null);
});

test('Undo puts a cleared Plan calculator back and leaves the other calculators as they are now', () => {
  const before = { goal: 5000, contribution: 200, freq: 'monthly' as const, rate: 3 };
  const cleared = emptyPlan();
  const later = { ...cleared, compoundInterest: { ...cleared.compoundInterest, principal: 1000 } };
  const restored = restoreCalculator(later, 'savingsGoal', before);
  assert.deepEqual(restored.savingsGoal, before);
  assert.equal(restored.compoundInterest.principal, 1000);
});

test('row deletes and Plan clears offer Undo, and Wad uses the shared chrome and toast (#417, #419)', () => {
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(app, /<AppChrome/);
  assert.match(app, /<Toast toast=\{toast\}/);
  assert.match(app, /tabs=\{tabs\}/);
  for (const message of ['Deleted income.', 'Deleted tax.', 'Deleted expense.']) assert.ok(app.includes(message), message);
  assert.match(app, /showToast\('Cleared ' \+ PLAN_NAMES\[key\] \+ '\.', \{/);
  assert.doesNotMatch(app, /className="toast"/);
});

test('Undo puts a cleared Loan & debt payoff calculator back and leaves the other calculators as they are now', () => {
  const before = { ...emptyPlan().payoff, mode: 'payment' as const, balance: 5000, apr: 19.99, payment: 200 };
  const cleared = emptyPlan();
  const later = { ...cleared, savingsGoal: { ...cleared.savingsGoal, goal: 900 } };
  const restored = restoreCalculator(later, 'payoff', before);
  assert.deepEqual(restored.payoff, before);
  assert.equal(restored.savingsGoal.goal, 900);
});
