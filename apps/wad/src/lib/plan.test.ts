import assert from 'node:assert/strict';
import { test } from 'node:test';
import { amortizedPayment, compoundInterest, formatMonthLabel, formatPayoffTime, formatTimeToGoal, investmentReturn, payoff, savingsGoal } from './plan.ts';
import { emptyPlan, type PlanState } from './data.ts';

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

const payoffState = (over: Partial<PlanState['payoff']> = {}): PlanState['payoff'] => ({ ...emptyPlan().payoff, ...over });

test('payoff Fixed term matches the standard amortized payment for auto and mortgage loans', () => {
  // $25,000 auto loan, 6% APR, 60 months: $483.32 a month.
  const auto = payoff(payoffState({ balance: 25000, apr: 6, term: 60, termUnit: 'months' }));
  assert.equal(auto.ok, true);
  assert.ok(Math.abs(auto.monthlyPayment - 483.32) < 0.01, String(auto.monthlyPayment));
  assert.equal(auto.months, 60);
  assert.ok(Math.abs(auto.totalPaid - auto.monthlyPayment * 60) < 0.01);
  assert.ok(Math.abs(auto.totalInterest - (auto.totalPaid - 25000)) < 1e-6);
  assert.equal(auto.hasExtra, false);
  assert.equal(auto.points[0].balance, 25000);
  assert.equal(auto.points[auto.points.length - 1].balance, 0);
  assert.equal(auto.points[auto.points.length - 1].month, 60);
  // $300,000 mortgage, 6.5% APR, 30 years: $1,896.20 a month.
  const home = payoff(payoffState({ balance: 300000, apr: 6.5, term: 30, termUnit: 'years' }));
  assert.ok(Math.abs(home.monthlyPayment - 1896.2) < 0.01, String(home.monthlyPayment));
  assert.equal(home.months, 360);
  assert.ok(home.points.length <= 62);
  assert.ok(Math.abs(amortizedPayment(300000, 0.065 / 12, 360) - home.monthlyPayment) < 1e-9);
});

test('payoff Fixed term at 0% APR splits the balance evenly', () => {
  const r = payoff(payoffState({ balance: 1200, apr: 0, term: 1, termUnit: 'years' }));
  assert.equal(r.ok, true);
  assert.equal(r.monthlyPayment, 100);
  assert.equal(r.months, 12);
  assert.equal(r.totalInterest, 0);
  assert.equal(r.totalPaid, 1200);
  assert.equal(r.points[6].balance, 600);
});

test('payoff Fixed term with an extra payment reports time and interest saved and a faster curve', () => {
  const base = payoffState({ balance: 300000, apr: 6.5, term: 30, termUnit: 'years' });
  const plain = payoff(base);
  const extra = payoff({ ...base, extra: 200 });
  assert.equal(extra.hasExtra, true);
  assert.equal(extra.monthlyPayment, plain.monthlyPayment);
  assert.ok(extra.months < plain.months);
  assert.equal(extra.timeSaved, plain.months - extra.months);
  assert.ok(Math.abs(extra.interestSaved - (plain.totalInterest - extra.totalInterest)) < 1e-6);
  assert.ok(extra.interestSaved > 0);
  const last = extra.points[extra.points.length - 1];
  assert.equal(last.month, plain.months);
  assert.equal(last.baseline, 0);
  const mid = extra.points.find((p) => p.month > 0 && p.month < extra.months)!;
  assert.ok(mid.balance < mid.baseline, `${mid.balance} < ${mid.baseline}`);
  const done = extra.points.find((p) => p.month >= extra.months)!;
  assert.equal(done.balance, 0);
  // 0% APR with extra: $1,200 over 12 months plus $100 extra is paid in 6 months.
  const zero = payoff(payoffState({ balance: 1200, apr: 0, term: 12, termUnit: 'months', extra: 100 }));
  assert.equal(zero.months, 6);
  assert.equal(zero.timeSaved, 6);
  assert.equal(zero.interestSaved, 0);
});

test('payoff Monthly payment pays a credit card balance down month by month', () => {
  // $5,000 at 19.99% APR paying $200 a month.
  const r = payoff(payoffState({ mode: 'payment', balance: 5000, apr: 19.99, payment: 200 }));
  assert.equal(r.ok, true);
  assert.equal(r.message, null);
  assert.equal(r.monthlyPayment, 200);
  let left = 5000;
  let months = 0;
  let interest = 0;
  while (left > 0.005) {
    const charge = (left * 0.1999) / 12;
    interest += charge;
    left = left + charge - Math.min(200, left + charge);
    months++;
  }
  assert.equal(r.months, months);
  assert.ok(Math.abs(r.totalInterest - interest) < 1e-6);
  assert.ok(Math.abs(r.totalPaid - (5000 + interest)) < 1e-6);
  assert.equal(r.points[r.points.length - 1].balance, 0);
  // 0% APR: $1,000 paying $300 a month takes 4 months, the last one partial.
  const zero = payoff(payoffState({ mode: 'payment', balance: 1000, apr: 0, payment: 300 }));
  assert.equal(zero.months, 4);
  assert.equal(zero.totalInterest, 0);
  assert.ok(Math.abs(zero.totalPaid - 1000) < 1e-9);
});

test('payoff Monthly payment warns when the payment does not cover the monthly interest', () => {
  const r = payoff(payoffState({ mode: 'payment', balance: 5000, apr: 24, payment: 100 }));
  assert.equal(r.ok, false);
  assert.equal(r.message, "Payment doesn't cover monthly interest ($100.00).");
  assert.deepEqual(r.points, []);
  const less = payoff(payoffState({ mode: 'payment', balance: 5000, apr: 24, payment: 50 }));
  assert.equal(less.message, "Payment doesn't cover monthly interest ($100.00).");
  for (const v of [r.months, r.totalInterest, r.totalPaid, r.monthlyPayment]) assert.ok(Number.isFinite(v));
  // A payment that only barely beats the interest runs past 100 years.
  const slow = payoff(payoffState({ mode: 'payment', balance: 100000, apr: 12, payment: 1000.001 }));
  assert.equal(slow.ok, false);
  assert.equal(slow.message, 'Not paid off within 100 years at this payment.');
  assert.deepEqual(slow.points, []);
});

test('payoff returns nothing for zero or empty inputs', () => {
  for (const s of [
    payoffState(),
    payoffState({ balance: 1000, term: 0 }),
    payoffState({ balance: 0, term: 12 }),
    payoffState({ mode: 'payment', balance: 1000, payment: 0 }),
    payoffState({ mode: 'payment', balance: 0, payment: 100 }),
  ]) {
    const r = payoff(s);
    assert.equal(r.ok, false);
    assert.equal(r.message, null);
    assert.deepEqual(r.points, []);
  }
});

test('formatPayoffTime and formatMonthLabel read in plain units', () => {
  assert.equal(formatPayoffTime(0), '—');
  assert.equal(formatPayoffTime(1), '1 month');
  assert.equal(formatPayoffTime(8), '8 months');
  assert.equal(formatPayoffTime(12), '1 year');
  assert.equal(formatPayoffTime(27), '2 years 3 months');
  assert.equal(formatPayoffTime(25), '2 years 1 month');
  assert.equal(formatMonthLabel(0), 'Now');
  assert.equal(formatMonthLabel(6), '6mo');
  assert.equal(formatMonthLabel(36), '3y');
});
