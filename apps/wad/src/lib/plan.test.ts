import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compoundInterest, formatTimeToGoal, investmentReturn, savingsGoal } from './plan.ts';

test('savingsGoal without interest is goal over contribution, rounded up', () => {
  const r = savingsGoal({ goal: 1000, contribution: 300, freq: 'monthly', rate: 0 });
  assert.equal(r.periods, 4);
  assert.equal(r.contributed, 1200);
  assert.equal(r.points[0].balance, 0);
  assert.equal(r.points[r.points.length - 1].balance, 1000);
});

test('savingsGoal with interest needs fewer periods', () => {
  const plain = savingsGoal({ goal: 10000, contribution: 100, freq: 'monthly', rate: 0 });
  const withRate = savingsGoal({ goal: 10000, contribution: 100, freq: 'monthly', rate: 6 });
  assert.equal(plain.periods, 100);
  assert.ok(withRate.periods < plain.periods);
  assert.ok(withRate.interest > 0);
});

test('savingsGoal returns nothing for missing inputs', () => {
  assert.equal(savingsGoal({ goal: 0, contribution: 10, freq: 'weekly', rate: 0 }).periods, 0);
  assert.deepEqual(savingsGoal({ goal: 100, contribution: 0, freq: 'weekly', rate: 5 }).points, []);
});

test('compoundInterest uses principal * (1 + r/n)^(n*years)', () => {
  const r = compoundInterest({ principal: 1000, rate: 12, compFreq: 'monthly', years: 1 });
  assert.ok(Math.abs(r.final - 1000 * 1.01 ** 12) < 1e-9);
  assert.equal(r.baseline, 1000);
  assert.deepEqual(compoundInterest({ principal: 0, rate: 5, compFreq: 'daily', years: 5 }).points, []);
});

test('investmentReturn adds monthly contributions, with and without a rate', () => {
  assert.equal(investmentReturn({ initial: 100, monthly: 10, rate: 0, years: 1 }).final, 220);
  const r = investmentReturn({ initial: 0, monthly: 100, rate: 12, years: 1 });
  assert.ok(Math.abs(r.final - (100 * (1.01 ** 12 - 1)) / 0.01) < 1e-9);
  assert.equal(r.baseline, 1200);
  assert.ok(r.gain > 0);
});

test('formatTimeToGoal reads in plain units', () => {
  assert.equal(formatTimeToGoal(0, 'monthly'), '—');
  assert.equal(formatTimeToGoal(1, 'monthly'), '1 month');
  assert.equal(formatTimeToGoal(10, 'weekly'), '10 weeks');
  assert.equal(formatTimeToGoal(60, 'monthly'), '5.0 years');
});
