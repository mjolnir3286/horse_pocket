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

test('investmentReturn with 0% inflation is unchanged and adds the what-if range', () => {
  const base = { initial: 1000, monthly: 100, rate: 7, years: 10 };
  const a = investmentReturn(base);
  const b = investmentReturn({ ...base, inflation: 0 });
  assert.deepEqual(a, b);
  assert.equal(a.real, false);
  const r = 0.07 / 12;
  assert.ok(Math.abs(a.final - (1000 * (1 + r) ** 120 + (100 * ((1 + r) ** 120 - 1)) / r)) < 1e-6);
  assert.equal(a.baseline, 1000 + 100 * 120);
  const last = a.points[a.points.length - 1];
  assert.ok(last.low < last.value && last.value < last.high);
  assert.equal(investmentReturn({ ...base, rate: 5 }).final, last.low);
  assert.equal(investmentReturn({ ...base, rate: 9 }).final, last.high);
  assert.deepEqual(a.points[0], { year: 0, value: 1000, baseline: 1000, low: 1000, high: 1000 });
});

test('investmentReturn shows today\'s dollars when inflation is set', () => {
  const base = { initial: 1000, monthly: 100, rate: 7, years: 10 };
  const nominal = investmentReturn(base);
  const real = investmentReturn({ ...base, inflation: 3 });
  assert.equal(real.real, true);
  const d = 1.03 ** 10;
  assert.ok(Math.abs(real.final - nominal.final / d) < 1e-6);
  const last = real.points[real.points.length - 1];
  assert.ok(Math.abs(last.low - nominal.points[10].low / d) < 1e-6);
  assert.ok(Math.abs(last.high - nominal.points[10].high / d) < 1e-6);
  // Each contribution is deflated for when it was made; a later contribution is worth less today.
  let contributed = 1000;
  for (let m = 1; m <= 120; m++) contributed += 100 / 1.03 ** (m / 12);
  assert.ok(Math.abs(real.baseline - contributed) < 1e-6);
  assert.ok(real.baseline < nominal.baseline && real.baseline > nominal.baseline / d);
  assert.ok(Math.abs(real.gain - (real.final - real.baseline)) < 1e-9);
});

test('investmentReturn handles a 0% return, a negative what-if rate, and empty input', () => {
  const zero = investmentReturn({ initial: 0, monthly: 50, rate: 0, years: 2, inflation: 2 });
  assert.equal(zero.points.length, 3);
  assert.ok(zero.points[2].low < zero.points[2].value && zero.points[2].value < zero.points[2].high);
  assert.deepEqual(investmentReturn({ initial: 0, monthly: 0, rate: 5, years: 5, inflation: 2 }).points, []);
  assert.equal(investmentReturn({ initial: 100, monthly: 0, rate: 5, years: 0, inflation: 2 }).real, false);
});
