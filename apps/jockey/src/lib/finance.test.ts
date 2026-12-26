import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CALCULATORS, CATEGORIES } from '../registry/calculators.ts';
import { REFERENCES, REFERENCE_GROUPS } from '../registry/references.ts';
import { EMPTY_DATA } from './data.ts';
import { resetCalculator } from './reset.ts';
import {
  FINANCE_FORMULAS,
  MARKUP_ROWS,
  PAY_PERIODS,
  RULE_OF_72_RATES,
  compoundInterest,
  discountSale,
  doublingYears,
  effectiveApy,
  loanPayoff,
  loanPayment,
  marginFromMarkup,
  markupFromMargin,
  markupMargin,
  money,
  monthsText,
  payRates,
  pct,
  tipTaxSplit,
} from './finance.ts';

const close = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);
const ok = <T,>(r: { ok: true; value: T } | { ok: false; error: string } | null): T => {
  assert.ok(r && r.ok, JSON.stringify(r));
  return r.value;
};
const err = (r: { ok: boolean; error?: string } | null) => {
  assert.ok(r && !r.ok, JSON.stringify(r));
  return r.error;
};

test('money, percent and months formatting', () => {
  assert.equal(money(1234.5), '$1,234.50');
  assert.equal(money(0), '$0.00');
  assert.equal(money(-3), '−$3.00');
  assert.equal(money(-0.001), '$0.00');
  assert.equal(money(1234567.891), '$1,234,567.89');
  assert.equal(pct(33.3333), '33.33%');
  assert.equal(pct(20), '20%');
  assert.equal(pct(5.1), '5.1%');
  assert.equal(pct(-12.5), '−12.5%');
  assert.equal(monthsText(38), '3 yr 2 mo');
  assert.equal(monthsText(24), '2 yr');
  assert.equal(monthsText(5), '5 mo');
});

test('tip, tax and split', () => {
  const r = ok(tipTaxSplit({ subtotal: '100', tax: '8', tip: '20', split: '4' }));
  close(r.tax, 8);
  close(r.tip, 20);
  close(r.total, 128);
  close(r.perPerson, 32);
  // Tip is on the pre-tax subtotal.
  const pre = ok(tipTaxSplit({ subtotal: '50', tax: '10', tip: '10' }));
  close(pre.tip, 5);
  close(pre.total, 60);
});

test('tip: split of 1 vs N, and empty optional fields', () => {
  const one = ok(tipTaxSplit({ subtotal: '80', tip: '18', split: '1' }));
  close(one.perPerson, 94.4);
  const three = ok(tipTaxSplit({ subtotal: '80', tip: '18', split: '3' }));
  close(three.perPerson, 94.4 / 3);
  assert.equal(three.split, 3);
  const bare = ok(tipTaxSplit({ subtotal: '40' }));
  close(bare.total, 40);
  close(bare.perPerson, 40);
  assert.equal(bare.split, 1);
  const zero = ok(tipTaxSplit({ subtotal: '0', tip: '20', split: '2' }));
  close(zero.total, 0);
});

test('tip: empty, invalid and negative inputs', () => {
  assert.equal(tipTaxSplit({}), null);
  assert.equal(tipTaxSplit({ tip: '20' }), null);
  assert.equal(err(tipTaxSplit({ subtotal: 'abc' })), "That isn't a number.");
  assert.equal(err(tipTaxSplit({ subtotal: '-5' })), "Subtotal can't be negative.");
  assert.equal(err(tipTaxSplit({ subtotal: '10', tip: '-1' })), "Tax and tip can't be negative.");
  assert.equal(err(tipTaxSplit({ subtotal: '10', split: '0' })), 'Split must be a whole number, 1 or more.');
  assert.equal(err(tipTaxSplit({ subtotal: '10', split: '2.5' })), 'Split must be a whole number, 1 or more.');
  assert.equal(err(tipTaxSplit({ subtotal: '10', split: '-2' })), 'Split must be a whole number, 1 or more.');
  assert.ok(err(tipTaxSplit({ subtotal: '1e308', tax: '1e300' })));
});

test('discount and sale price', () => {
  const r = ok(discountSale({ original: '80', discount: '25', saleTax: '10' }));
  close(r.savings, 20);
  close(r.sale, 60);
  close(r.tax, 6);
  close(r.final, 66);
  const none = ok(discountSale({ original: '80', discount: '0' }));
  close(none.savings, 0);
  close(none.sale, 80);
  close(none.final, 80);
  const blank = ok(discountSale({ original: '50' }));
  close(blank.final, 50);
  const all = ok(discountSale({ original: '50', discount: '100' }));
  close(all.final, 0);
  assert.equal(discountSale({}), null);
  assert.equal(discountSale({ discount: '10' }), null);
  assert.equal(err(discountSale({ original: '-1' })), "Price can't be negative.");
  assert.equal(err(discountSale({ original: '10', discount: '120' })), 'Discount must be from 0% to 100%.');
  assert.equal(err(discountSale({ original: '10', discount: '-5' })), 'Discount must be from 0% to 100%.');
  assert.equal(err(discountSale({ original: '10', saleTax: '-1' })), "Tax can't be negative.");
  assert.equal(err(discountSale({ original: 'x' })), "That isn't a number.");
});

test('markup and margin from cost and selling price', () => {
  const r = ok(markupMargin({ cost: '40', price: '50' }));
  close(r.profit, 10);
  close(r.margin!, 20);
  close(r.markup!, 25);
  assert.equal(r.solved, 'profit');
  const loss = ok(markupMargin({ cost: '50', price: '40' }));
  close(loss.profit, -10);
  close(loss.margin!, -25);
  const free = ok(markupMargin({ cost: '0', price: '10' }));
  assert.equal(free.markup, null);
  close(free.margin!, 100);
  const zeroPrice = ok(markupMargin({ cost: '10', price: '0' }));
  assert.equal(zeroPrice.margin, null);
});

test('markup and margin from a target', () => {
  const m = ok(markupMargin({ cost: '40', target: '25', targetKind: 'markup' }));
  close(m.price, 50);
  close(m.margin!, 20);
  assert.equal(m.solved, 'price');
  const g = ok(markupMargin({ cost: '40', target: '20', targetKind: 'margin' }));
  close(g.price, 50);
  close(g.markup!, 25);
  // Selling price wins when both are filled.
  const both = ok(markupMargin({ cost: '40', price: '80', target: '25' }));
  close(both.markup!, 100);
  assert.equal(markupMargin({}), null);
  assert.equal(markupMargin({ cost: '40' }), null);
  assert.equal(markupMargin({ price: '40' }), null);
  assert.equal(err(markupMargin({ cost: '-1', price: '2' })), "Cost can't be negative.");
  assert.equal(err(markupMargin({ cost: '1', price: '-2' })), "Selling price can't be negative.");
  assert.equal(err(markupMargin({ cost: '1', target: '100', targetKind: 'margin' })), 'Margin must be below 100%.');
  assert.equal(err(markupMargin({ cost: '1', target: '-100', targetKind: 'markup' })), 'Markup must be above −100%.');
});

test('pay-period math', () => {
  const r = ok(payRates({ from: 'hourly', hourly: '25' }));
  close(r.annual, 52000);
  close(r.rates.daily, 200);
  close(r.rates.weekly, 1000);
  close(r.rates.biweekly, 2000);
  close(r.rates.semimonthly, 52000 / 24);
  close(r.rates.monthly, 52000 / 12);
  close(r.rates.annual, 52000);
  const salary = ok(payRates({ from: 'annual', annual: '62,400' }));
  close(salary.rates.hourly, 30);
  close(salary.rates.biweekly, 2400);
  close(salary.rates.semimonthly, 2600);
  close(salary.rates.monthly, 5200);
  const biweekly = ok(payRates({ from: 'biweekly', biweekly: '2000' }));
  close(biweekly.rates.hourly, 25);
  const semi = ok(payRates({ from: 'semimonthly', semimonthly: '1000' }));
  close(semi.annual, 24000);
  for (const p of PAY_PERIODS) {
    const back = ok(payRates({ from: p.id, [p.id]: String(r.rates[p.id]) }));
    close(back.annual, 52000, 1e-6);
  }
});

test('pay rates with custom hours and weeks, and bad inputs', () => {
  const r = ok(payRates({ from: 'hourly', hourly: '20', hoursWeek: '30', weeksYear: '50' }));
  close(r.annual, 30000);
  close(r.rates.daily, 120);
  close(r.rates.weekly, 600);
  close(r.rates.biweekly, 30000 / 26);
  const zero = ok(payRates({ from: 'monthly', monthly: '0' }));
  close(zero.annual, 0);
  assert.equal(payRates({}), null);
  assert.equal(payRates({ from: 'annual', hourly: '20' }), null);
  assert.equal(err(payRates({ from: 'hourly', hourly: '-1' })), "Pay can't be negative.");
  assert.equal(err(payRates({ from: 'hourly', hourly: 'ten' })), "That isn't a number.");
  assert.equal(err(payRates({ from: 'hourly', hourly: '10', hoursWeek: '0' })), 'Hours per week must be above 0 and at most 168.');
  assert.equal(err(payRates({ from: 'hourly', hourly: '10', weeksYear: '60' })), 'Weeks per year must be above 0 and at most 53.');
});

test('loan payment', () => {
  // $200,000 at 6% for 30 years: $1,199.10 a month.
  const r = ok(loanPayoff({ principal: '200000', apr: '6', term: '30' }));
  close(r.payment, 1199.101, 1e-3);
  assert.equal(r.months, 360);
  close(r.totalPaid, r.payment * 360, 1e-4);
  close(r.totalInterest, r.totalPaid - 200000, 1e-4);
  assert.equal(r.payoffMonths, 360);
  close(r.interestSaved, 0);
  const months = ok(loanPayoff({ principal: '200000', apr: '6', term: '360', termUnit: 'months' }));
  close(months.payment, r.payment);
});

test('loan with 0% APR', () => {
  const r = ok(loanPayoff({ principal: '12000', apr: '0', term: '2' }));
  close(r.payment, 500);
  close(r.totalInterest, 0, 1e-6);
  close(r.totalPaid, 12000, 1e-6);
  const blank = ok(loanPayoff({ principal: '1200', term: '12', termUnit: 'months' }));
  close(blank.payment, 100);
  const extra = ok(loanPayoff({ principal: '1200', apr: '0', term: '12', termUnit: 'months', extra: '100' }));
  assert.equal(extra.payoffMonths, 6);
  close(extra.payoffPaid, 1200, 1e-6);
  close(loanPayment(1200, 0, 12), 100);
});

test('loan with extra payments', () => {
  const r = ok(loanPayoff({ principal: '200000', apr: '6', term: '30', extra: '200' }));
  assert.ok(r.payoffMonths < 360);
  assert.ok(r.interestSaved > 0);
  close(r.interestSaved, r.totalInterest - r.payoffInterest, 1e-6);
  // $200 extra on this loan pays it off in 252 months (21 yr).
  assert.ok(r.payoffMonths === 252, String(r.payoffMonths));
  assert.ok(r.payoffPaid < r.totalPaid);
});

test('loan: empty, invalid and negative inputs', () => {
  assert.equal(loanPayoff({}), null);
  assert.equal(loanPayoff({ principal: '1000' }), null);
  assert.equal(err(loanPayoff({ principal: '0', term: '5' })), 'Loan amount must be above 0.');
  assert.equal(err(loanPayoff({ principal: '-100', term: '5' })), 'Loan amount must be above 0.');
  assert.equal(err(loanPayoff({ principal: '100', apr: '-1', term: '5' })), "APR can't be negative.");
  assert.equal(err(loanPayoff({ principal: '100', term: '0' })), 'Term must be at least 1 month.');
  assert.equal(err(loanPayoff({ principal: '100', term: '1.5', termUnit: 'months' })), 'Term must be a whole number of months.');
  assert.equal(err(loanPayoff({ principal: '100', term: '101' })), 'Term can be up to 100 years.');
  assert.equal(err(loanPayoff({ principal: '100', term: '5', extra: '-5' })), "Extra payment can't be negative.");
  assert.equal(err(loanPayoff({ principal: 'abc', term: '5' })), "That isn't a number.");
  const one = ok(loanPayoff({ principal: '1000', apr: '12', term: '1', termUnit: 'months' }));
  close(one.payment, 1010);
});

test('compound interest without contributions', () => {
  const annual = ok(compoundInterest({ principal: '1000', rate: '5', years: '1', compounding: 'annually' }));
  close(annual.balance, 1050);
  close(annual.apy, 5);
  const monthly = ok(compoundInterest({ principal: '1000', rate: '5', years: '1', compounding: 'monthly' }));
  close(monthly.balance, 1000 * Math.pow(1 + 0.05 / 12, 12));
  close(monthly.contributed, 1000);
  close(monthly.interest, monthly.balance - 1000);
  const daily = ok(compoundInterest({ principal: '1000', rate: '5', years: '10', compounding: 'daily' }));
  close(daily.balance, 1000 * Math.pow(1 + 0.05 / 365, 3650), 1e-6);
  const quarterly = ok(compoundInterest({ principal: '1000', rate: '8', years: '3', compounding: 'quarterly' }));
  close(quarterly.balance, 1000 * Math.pow(1.02, 12));
  close(effectiveApy(12, 12), 12.6825, 1e-4);
});

test('compound interest with contributions', () => {
  // $0 start, $100 a month, 6% compounded monthly, 1 year: future value of an ordinary annuity.
  const i = 0.06 / 12;
  const m = ok(compoundInterest({ principal: '0', contribution: '100', contribFreq: 'monthly', rate: '6', years: '1', compounding: 'monthly' }));
  close(m.balance, (100 * (Math.pow(1 + i, 12) - 1)) / i, 1e-6);
  close(m.contributed, 1200);
  // Annual contributions, annual compounding.
  const a = ok(compoundInterest({ principal: '1000', contribution: '500', contribFreq: 'annual', rate: '5', years: '3', compounding: 'annually' }));
  let expect = 1000;
  for (let k = 0; k < 3; k++) expect = expect * 1.05 + 500;
  close(a.balance, expect, 1e-6);
  close(a.contributed, 2500);
  // Monthly contributions with quarterly and daily compounding match the equivalent monthly rate.
  const q = ok(compoundInterest({ principal: '0', contribution: '100', rate: '6', years: '2', compounding: 'quarterly' }));
  const iq = Math.pow(1.015, 1 / 3) - 1;
  close(q.balance, (100 * (Math.pow(1 + iq, 24) - 1)) / iq, 1e-6);
  const d = ok(compoundInterest({ principal: '0', contribution: '100', rate: '6', years: '2', compounding: 'daily' }));
  const id = Math.pow(1 + 0.06 / 365, 365 / 12) - 1;
  close(d.balance, (100 * (Math.pow(1 + id, 24) - 1)) / id, 1e-6);
  // 0% rate: balance is just what was put in.
  const zero = ok(compoundInterest({ principal: '100', contribution: '50', rate: '0', years: '2' }));
  close(zero.balance, 1300);
  close(zero.interest, 0);
  // Fractional years grow for the partial month.
  const half = ok(compoundInterest({ principal: '1000', rate: '12', years: '0.5', compounding: 'monthly' }));
  close(half.balance, 1000 * Math.pow(1.01, 6), 1e-6);
});

test('compound interest: empty, invalid and negative inputs', () => {
  assert.equal(compoundInterest({}), null);
  assert.equal(compoundInterest({ principal: '100' }), null);
  assert.equal(compoundInterest({ years: '5' }), null);
  assert.equal(err(compoundInterest({ principal: '-1', years: '1' })), "Amounts can't be negative.");
  assert.equal(err(compoundInterest({ principal: '1', contribution: '-1', years: '1' })), "Amounts can't be negative.");
  assert.equal(err(compoundInterest({ principal: '1', years: '-1' })), "Years can't be negative.");
  assert.equal(err(compoundInterest({ principal: '1', years: '200' })), 'Years can be up to 100.');
  assert.equal(err(compoundInterest({ principal: 'x', years: '1' })), "That isn't a number.");
  assert.ok(err(compoundInterest({ principal: '1', rate: '-200', years: '1', compounding: 'annually' })));
  const loss = ok(compoundInterest({ principal: '1000', rate: '-10', years: '1', compounding: 'annually' }));
  close(loss.balance, 900);
});

test('reference tables', () => {
  close(doublingYears(6).rule, 12);
  close(doublingYears(6).exact, 11.8957, 1e-4);
  assert.equal(RULE_OF_72_RATES.length, 11);
  close(marginFromMarkup(25), 20);
  close(marginFromMarkup(50), 33.3333, 1e-4);
  close(marginFromMarkup(100), 50);
  close(markupFromMargin(20), 25);
  assert.equal(MARKUP_ROWS.length, 9);
  assert.equal(FINANCE_FORMULAS.length, 8);
});

test('finance calculators are listed in a Finance category and link the finance chart', () => {
  assert.ok(CATEGORIES.some((c) => c.id === 'finance' && c.name === 'Finance'));
  const ids = ['tip', 'discount', 'pay', 'loan', 'compound'];
  for (const id of ids) {
    const c = CALCULATORS.find((x) => x.id === id);
    assert.equal(c?.category, 'finance', id);
    assert.deepEqual(c?.refs, ['finance'], id);
  }
  const chart = REFERENCES.find((r) => r.id === 'finance');
  assert.equal(chart?.group, 'finance');
  assert.ok(REFERENCE_GROUPS.some((g) => g.id === 'finance'));
});

test('reset clears each finance form and leaves the others alone', () => {
  const inputs = { tip: { subtotal: '10' }, discount: { original: '5' }, pay: { hourly: '20' }, loan: { principal: '1' }, compound: { years: '2' } };
  const data = { ...EMPTY_DATA, inputs };
  for (const id of Object.keys(inputs)) {
    const next = resetCalculator(data, id);
    assert.equal(next.inputs[id], undefined, id);
    assert.equal(Object.keys(next.inputs).length, 4, id);
  }
});
