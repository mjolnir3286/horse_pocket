import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DATA_STORE, LEGACY_DATA_KEY, MAX_ROWS, MAX_YEARS, emptyData, sanitizeData } from './data.ts';

const income = { id: 'a', name: 'Job', category: 'Payroll', amount: 10, timeframe: 'hourly', hoursPerWeek: 40 };

test('the old localStorage key keeps the wad_ prefix so Reset clears it', () => {
  assert.ok(LEGACY_DATA_KEY.startsWith('wad_'));
  assert.equal(typeof DATA_STORE, 'string');
});

test('sanitizeData refuses non-objects and rebuilds known fields only', () => {
  assert.equal(sanitizeData(null), null);
  assert.equal(sanitizeData([]), null);
  const raw = JSON.parse('{"__proto__":{"x":1},"constructor":{"y":1},"evil":1,"incomeRows":[{"id":"a","name":"Job","category":"Payroll","amount":10,"timeframe":"hourly","hoursPerWeek":40,"extra":1}]}');
  const data = sanitizeData(raw);
  assert.deepEqual(data?.incomeRows, [income]);
  assert.equal(Object.hasOwn(data as object, 'evil'), false);
  assert.equal(Object.hasOwn(data as object, 'constructor'), false);
});

test('sanitizeData falls back to defaults for missing lists and bad values', () => {
  const data = sanitizeData({ timeframe: 'hourly', taxes: 'x', expenses: [{ id: 'e', name: 5, type: 'Bill', amount: 1 }] });
  assert.equal(data?.timeframe, 'monthly');
  assert.deepEqual(data?.taxes.map((t) => t.name), emptyData().taxes.map((t) => t.name));
  assert.deepEqual(data?.expenses, []);
});

test('sanitizeData drops bad rows and fixes odd values', () => {
  const data = sanitizeData({
    incomeRows: [
      { ...income, category: 'Bogus' },
      { ...income, id: 'b', category: 'Tips', timeframe: 'hourly', amount: -5, name: 'n'.repeat(80) },
    ],
    expenses: [{ id: 'e', name: 'Rent', type: '<script>', amount: 500 }],
  });
  assert.equal(data?.incomeRows.length, 1);
  assert.equal(data?.incomeRows[0].timeframe, 'monthly');
  assert.equal(data?.incomeRows[0].amount, 0);
  assert.equal(data?.incomeRows[0].name.length, 50);
  assert.equal(data?.expenses[0].type, 'Other');
});

test('sanitizeData caps rows and plan years', () => {
  const many = Array.from({ length: MAX_ROWS + 20 }, (_, i) => ({ id: String(i), name: 'x', mode: 'dollar', value: 1 }));
  const data = sanitizeData({ taxes: many, plan: { compoundInterest: { years: 1e9, compFreq: 'bad' } } });
  assert.equal(data?.taxes.length, MAX_ROWS);
  assert.equal(data?.plan.compoundInterest.years, MAX_YEARS);
  assert.equal(data?.plan.compoundInterest.compFreq, 'monthly');
});

test('sanitizePlan loads older plans without inflation as 0% and keeps a saved inflation', async () => {
  const { sanitizePlan, emptyPlan } = await import('./data.ts');
  assert.equal(emptyPlan().investmentReturn.inflation, 0);
  const old = sanitizePlan({ investmentReturn: { initial: 500, monthly: 50, rate: 6, years: 20 } });
  assert.equal(old.investmentReturn.inflation, 0);
  assert.equal(old.investmentReturn.initial, 500);
  assert.equal(sanitizePlan({ investmentReturn: { inflation: 2.5 } }).investmentReturn.inflation, 2.5);
  assert.equal(sanitizePlan({ investmentReturn: { inflation: -1 } }).investmentReturn.inflation, 0);
  assert.equal(sanitizePlan({ investmentReturn: { inflation: 'x' } }).investmentReturn.inflation, 0);
});

test('sanitizePlan loads older plans and backups without payoff, and cleans a saved payoff', async () => {
  const { sanitizePlan, sanitizeData, emptyPlan } = await import('./data.ts');
  assert.deepEqual(emptyPlan().payoff, { mode: 'term', balance: 0, apr: 0, term: 0, termUnit: 'years', extra: 0, payment: 0 });
  const old = sanitizePlan({ savingsGoal: { goal: 1000 }, investmentReturn: { initial: 500 } });
  assert.deepEqual(old.payoff, emptyPlan().payoff);
  assert.equal(old.savingsGoal.goal, 1000);
  assert.deepEqual(sanitizePlan({ payoff: 'bad' }).payoff, emptyPlan().payoff);
  const saved = { mode: 'payment', balance: 5000, apr: 19.99, term: 36, termUnit: 'months', extra: 25, payment: 200 };
  assert.deepEqual(sanitizePlan({ payoff: saved }).payoff, saved);
  assert.deepEqual(sanitizeData({ plan: { payoff: saved } })?.plan.payoff, saved);
  const dirty = sanitizePlan({ payoff: { mode: 'x', balance: -5, apr: 'y', term: 1e9, termUnit: 'months', extra: Infinity, payment: -1 } }).payoff;
  assert.deepEqual(dirty, { ...emptyPlan().payoff, termUnit: 'months', term: 1200 });
  assert.equal(sanitizePlan({ payoff: { term: 150, termUnit: 'years' } }).payoff.term, 100);
});
