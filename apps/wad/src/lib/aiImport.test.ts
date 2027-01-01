import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_IMPORT_JSON_BYTES,
  PAYSTUB_PROMPT,
  STATEMENT_PROMPT,
  aiPrompt,
  applyImport,
  buildReview,
  countSelected,
  defaultReviewState,
  parseImportJson,
  stripCodeFences,
  type ParsedImport,
  type ReviewState,
} from './aiImport.ts';
import { MAX_ROWS, NAME_MAX, TAX_NAME_MAX, emptyData, type AppData } from './data.ts';

const wrap = (body: Record<string, unknown>) => JSON.stringify({ format: 'wad-import', version: 1, ...body });

function ok(text: string, display: AppData['timeframe'] = 'monthly'): ParsedImport {
  const result = parseImportJson(text, display);
  assert.equal(result.ok, true, result.ok ? '' : result.error);
  return (result as { ok: true; result: ParsedImport }).result;
}

function data(overrides: Partial<AppData> = {}): AppData {
  return { ...emptyData(), incomeRows: [], taxes: [], expenses: [], ...overrides };
}

let counter = 0;
const ids = () => 'new-' + ++counter;

test('both prompts carry the versioned schema, an example, and the PII rules', () => {
  for (const prompt of [STATEMENT_PROMPT, PAYSTUB_PROMPT]) {
    assert.match(prompt, /"format": "wad-import"/);
    assert.match(prompt, /"version": 1/);
    assert.match(prompt, /remove all personal information/);
    assert.match(prompt, /account, card or routing numbers/);
    assert.match(prompt, /Social Security numbers/);
    assert.match(prompt, /addresses, phone numbers/);
    assert.match(prompt, /JSON only/);
  }
  assert.match(STATEMENT_PROMPT, /"flagged": true/);
  assert.match(PAYSTUB_PROMPT, /Payroll, Freelance/);
  assert.match(PAYSTUB_PROMPT, /gross pay/);
  assert.match(PAYSTUB_PROMPT, /monthly amount/);
  assert.equal(aiPrompt('paystub'), PAYSTUB_PROMPT);
  assert.equal(aiPrompt('statement'), STATEMENT_PROMPT);
});

test('the prompt examples parse as valid imports', () => {
  const statementStart = STATEMENT_PROMPT.indexOf('{');
  const statementEnd = STATEMENT_PROMPT.lastIndexOf('}');
  const statement = ok(STATEMENT_PROMPT.slice(statementStart, statementEnd + 1));
  assert.equal(statement.income.length, 0);
  assert.ok(statement.expenses.length >= 1);
  assert.equal(statement.skipped, 0);

  const paystubStart = PAYSTUB_PROMPT.indexOf('{');
  const paystubEnd = PAYSTUB_PROMPT.lastIndexOf('}');
  const paystub = ok(PAYSTUB_PROMPT.slice(paystubStart, paystubEnd + 1));
  assert.ok(paystub.income.length >= 1);
  assert.equal(paystub.skipped, 0);
});

test('the statement prompt example has no income list', () => {
  const start = STATEMENT_PROMPT.indexOf('{');
  const end = STATEMENT_PROMPT.lastIndexOf('}');
  const example = JSON.parse(STATEMENT_PROMPT.slice(start, end + 1)) as Record<string, unknown>;
  assert.equal('income' in example, false);
  assert.ok(Array.isArray(example.expenses));
});

test('stripCodeFences removes json and plain fences and whitespace', () => {
  assert.equal(stripCodeFences('```json\n{"a":1}\n```'), '{"a":1}');
  assert.equal(stripCodeFences('  ```\n{"a":1}\n```  '), '{"a":1}');
  assert.equal(stripCodeFences('\uFEFF {"a":1} '), '{"a":1}');
  assert.equal(stripCodeFences('{"a":1}'), '{"a":1}');
});

test('fenced JSON parses', () => {
  const parsed = ok('```json\n' + wrap({ income: [{ name: 'Pay', category: 'Payroll', amount: 10, timeframe: 'weekly' }] }) + '\n```');
  assert.equal(parsed.income.length, 1);
});

test('malformed or unusable JSON gives a short error with a reason', () => {
  const cases: [string, RegExp][] = [
    ['', /Nothing was pasted/],
    ['{nope', /isn't valid JSON/],
    ['[1,2]', /should be a JSON object/],
    ['{"format":"other","version":1}', /not a Wad import/],
    [JSON.stringify({ format: 'wad-import', version: 2, income: [] }), /newer Wad/],
    [JSON.stringify({ format: 'wad-import', income: [] }), /version is missing/],
    [wrap({ income: [], expenses: [] }), /no usable rows/],
    [wrap({ expenses: [{ name: 'x', amount: 0 }] }), /no usable rows/],
  ];
  for (const [text, reason] of cases) {
    const result = parseImportJson(text, 'monthly');
    assert.equal(result.ok, false, text);
    if (!result.ok) {
      assert.match(result.error, /^Couldn't read that JSON\. /);
      assert.match(result.error, reason);
    }
  }
});

test('JSON over the size cap is refused', () => {
  const big = wrap({ income: [{ name: 'a'.repeat(10), amount: 1 }], pad: 'x'.repeat(MAX_IMPORT_JSON_BYTES) });
  const result = parseImportJson(big, 'monthly');
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.error, /too large/);
});

test('unsafe keys are refused anywhere in the JSON', () => {
  for (const key of ['__proto__', 'constructor', 'prototype']) {
    const text = '{"format":"wad-import","version":1,"income":[{"name":"Pay","amount":5,"' + key + '":{"polluted":true}}]}';
    const result = parseImportJson(text, 'monthly');
    assert.equal(result.ok, false, key);
    if (!result.ok) assert.match(result.error, /keys Wad does not allow/);
  }
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
});

test('rows are rebuilt from known fields, names trimmed to limits, bad rows skipped', () => {
  const parsed = ok(
    wrap({
      income: [
        { name: '  Primary   Paycheck ', category: 'payroll', amount: '1850.00', timeframe: 'Bi-Weekly', id: 'evil', extra: 1 },
        { name: 'x'.repeat(80), amount: 5 },
        { name: '', amount: 5 },
        { name: 'Zero', amount: 0 },
        { name: 'Negative', amount: -3 },
        { name: 'Text', amount: 'lots' },
        { name: 'Odd schedule', amount: 5, timeframe: 'fortnight' },
        'nope',
      ],
      taxes: [{ name: 'y'.repeat(60), mode: 'dollar', value: 10 }],
    })
  );
  assert.deepEqual(parsed.income[0], {
    key: 'income-0',
    name: 'Primary Paycheck',
    category: 'Payroll',
    amount: 1850,
    timeframe: 'biweekly',
    hoursPerWeek: 40,
  });
  assert.equal(parsed.income[1].name.length, NAME_MAX);
  assert.equal(parsed.income.length, 2);
  assert.equal(parsed.taxes[0].name.length, TAX_NAME_MAX);
  assert.equal(parsed.skipped, 6);
});

test('unknown categories and types fall back, custom types kept when clean', () => {
  const parsed = ok(
    wrap({
      income: [{ name: 'Side', category: 'Crypto', amount: 5 }],
      expenses: [
        { name: 'A', type: 'subscription', amount: 1 },
        { name: 'B', type: 'Pet care', amount: 1 },
        { name: 'C', type: '<script>', amount: 1 },
        { name: 'D', amount: 1 },
      ],
    })
  );
  assert.equal(parsed.income[0].category, 'Other');
  assert.deepEqual(parsed.expenses.map((e) => e.type), ['Subscription', 'Pet care', 'Other', 'Other']);
});

test('hourly income only for Payroll or Freelance', () => {
  const parsed = ok(
    wrap({
      income: [
        { name: 'Hourly job', category: 'Payroll', amount: 20, timeframe: 'hourly', hoursPerWeek: 32 },
        { name: 'Odd', category: 'Tips', amount: 20, timeframe: 'hourly' },
      ],
    })
  );
  assert.equal(parsed.income[0].timeframe, 'hourly');
  assert.equal(parsed.income[0].hoursPerWeek, 32);
  assert.equal(parsed.income[1].timeframe, 'monthly');
});

test('expenses and dollar taxes convert from their timeframe into the display period', () => {
  const body = {
    taxes: [
      { name: 'Federal Income', mode: 'dollar', value: 1200, timeframe: 'yearly' },
      { name: 'State Income', mode: 'dollar', value: 50 },
      { name: 'Medicare', mode: 'percent', value: 1.45, timeframe: 'yearly' },
    ],
    expenses: [
      { name: 'Yearly bill', amount: 1200, timeframe: 'yearly' },
      { name: 'Weekly bill', amount: 10, timeframe: 'weekly' },
      { name: 'Default', amount: 30 },
    ],
  };
  const monthly = ok(wrap(body), 'monthly');
  assert.deepEqual(monthly.taxes.map((t) => t.value), [100, 50, 1.45]);
  assert.deepEqual(monthly.expenses.map((e) => e.amount).sort((a, b) => a - b), [30, 43.33, 100]);

  const weekly = ok(wrap(body), 'weekly');
  assert.equal(weekly.taxes[0].value, 23.08);
  assert.equal(weekly.taxes[1].value, 11.54);
  assert.equal(weekly.expenses.find((e) => e.name === 'Default')?.amount, 6.92);
});

test('income keeps its own schedule', () => {
  const parsed = ok(wrap({ income: [{ name: 'Pay', amount: 1000, timeframe: 'biweekly' }] }), 'yearly');
  assert.equal(parsed.income[0].amount, 1000);
  assert.equal(parsed.income[0].timeframe, 'biweekly');
});

test('expenses: recurring first, one-time after, flagged last', () => {
  const parsed = ok(
    wrap({
      expenses: [
        { name: 'One-time', amount: 5, recurring: false },
        { name: 'Card', amount: 5, flagged: true, note: 'Credit card payment' },
        { name: 'Rent', amount: 5 },
        { name: 'Phone', amount: 5, recurring: true },
      ],
    })
  );
  assert.deepEqual(parsed.expenses.map((e) => e.name), ['Rent', 'Phone', 'One-time', 'Card']);
  assert.equal(parsed.expenses[3].note, 'Credit card payment');
});

test('lists are capped at MAX_ROWS and the extras counted', () => {
  const expenses = Array.from({ length: MAX_ROWS + 3 }, (_, i) => ({ name: 'E' + i, amount: 1 }));
  const parsed = ok(wrap({ expenses }));
  assert.equal(parsed.expenses.length, MAX_ROWS);
  assert.equal(parsed.overLimit, 3);
});

test('matches existing rows by trimmed, case-insensitive name', () => {
  const parsed = ok(
    wrap({
      income: [{ name: 'primary paycheck', amount: 1900, timeframe: 'biweekly' }],
      taxes: [{ name: 'Federal Income', value: 300 }],
      expenses: [
        { name: ' Netflix ', amount: 17.99 },
        { name: 'Gym', amount: 30 },
        { name: 'Card Payment', amount: 200, flagged: true },
      ],
    })
  );
  const current = data({
    incomeRows: [{ id: 'i1', name: 'Primary Paycheck ', category: 'Payroll', amount: 1850, timeframe: 'biweekly', hoursPerWeek: 40 }],
    taxes: [{ id: 'federal', name: 'Federal Income', mode: 'dollar', value: 0 }],
    expenses: [{ id: 'e1', name: 'NETFLIX', type: 'Subscription', amount: 15.99 }],
  });
  const review = buildReview(parsed, current);
  const byName = (n: string) => review.find((r) => r.name.trim().toLowerCase() === n)!;
  assert.equal(byName('primary paycheck').match?.id, 'i1');
  assert.equal(byName('primary paycheck').match?.identical, false);
  assert.equal(byName('federal income').match?.id, 'federal');
  assert.equal(byName('netflix').match?.label, '$15.99');
  assert.equal(byName('gym').match, null);
  assert.equal(byName('card payment').flagged, true);

  assert.deepEqual(defaultReviewState(byName('netflix')), { kind: 'match', choice: 'skip' });
  assert.deepEqual(defaultReviewState(byName('gym')), { kind: 'new', add: true });
  assert.deepEqual(defaultReviewState(byName('card payment')), { kind: 'new', add: false });
});

test('identical amounts are marked identical; blank starter rows never match', () => {
  const parsed = ok(wrap({ expenses: [{ name: 'Rent', amount: 900 }], income: [{ name: 'Pay', amount: 1 }] }));
  const current = data({
    expenses: [{ id: 'r', name: 'rent', type: 'Bill', amount: 900 }],
    incomeRows: [{ id: 'blank', name: '', category: 'Payroll', amount: 0, timeframe: 'monthly', hoursPerWeek: 40 }],
  });
  const review = buildReview(parsed, current);
  assert.equal(review.find((r) => r.name === 'Rent')?.match?.identical, true);
  assert.equal(review.find((r) => r.name === 'Pay')?.match, null);
});

test('percent tax match shows a percent label', () => {
  const parsed = ok(wrap({ taxes: [{ name: 'Social Security', mode: 'percent', value: 6.2 }] }));
  const review = buildReview(parsed, data({ taxes: [{ id: 's', name: 'Social Security', mode: 'percent', value: 6.2 }] }));
  assert.equal(review[0].match?.label, '6.2%');
  assert.equal(review[0].match?.identical, true);
});

test('merge adds, updates and skips only as chosen, and never removes anything', () => {
  const parsed = ok(
    wrap({
      income: [{ name: 'Pay', amount: 2000, timeframe: 'biweekly' }],
      expenses: [
        { name: 'Netflix', amount: 17.99 },
        { name: 'Gym', amount: 30 },
        { name: 'Card Payment', amount: 200, flagged: true },
      ],
    })
  );
  const current = data({
    incomeRows: [{ id: 'i1', name: 'Pay', category: 'Payroll', amount: 1850, timeframe: 'biweekly', hoursPerWeek: 40 }],
    taxes: [{ id: 'federal', name: 'Federal Income', mode: 'dollar', value: 111 }],
    expenses: [
      { id: 'e1', name: 'Netflix', type: 'Subscription', amount: 15.99 },
      { id: 'e2', name: 'Rent', type: 'Bill', amount: 900 },
    ],
  });
  const review = buildReview(parsed, current);
  const key = (n: string) => review.find((r) => r.name === n)!.key;
  const states: Record<string, ReviewState> = {
    [key('Pay')]: { kind: 'match', choice: 'update' },
    [key('Netflix')]: { kind: 'match', choice: 'skip' },
    [key('Gym')]: { kind: 'new', add: true },
    [key('Card Payment')]: { kind: 'new', add: false },
  };
  assert.equal(countSelected(review, states), 2);
  const outcome = applyImport(current, parsed, review, states, ids);
  assert.equal(outcome.added, 1);
  assert.equal(outcome.updated, 1);
  assert.equal(outcome.changes.incomeRows?.[0].amount, 2000);
  assert.equal(outcome.changes.incomeRows?.[0].id, 'i1');
  assert.deepEqual(outcome.changes.expenses?.map((e) => [e.name, e.amount]), [['Netflix', 15.99], ['Rent', 900], ['Gym', 30]]);
  assert.equal(outcome.changes.taxes, undefined);
});

test('default choices change nothing that exists', () => {
  const parsed = ok(wrap({ expenses: [{ name: 'Netflix', amount: 17.99 }, { name: 'Card', amount: 5, flagged: true }] }));
  const current = data({ expenses: [{ id: 'e1', name: 'Netflix', type: 'Subscription', amount: 15.99 }] });
  const review = buildReview(parsed, current);
  const outcome = applyImport(current, parsed, review, {}, ids);
  assert.deepEqual(outcome.changes, {});
  assert.equal(outcome.added + outcome.updated, 0);
});

test('add as new keeps the existing row and adds another', () => {
  const parsed = ok(wrap({ expenses: [{ name: 'Netflix', amount: 17.99, type: 'Subscription' }] }));
  const current = data({ expenses: [{ id: 'e1', name: 'Netflix', type: 'Subscription', amount: 15.99 }] });
  const review = buildReview(parsed, current);
  const outcome = applyImport(current, parsed, review, { [review[0].key]: { kind: 'match', choice: 'add' } }, ids);
  assert.equal(outcome.changes.expenses?.length, 2);
  assert.equal(outcome.changes.expenses?.[1].amount, 17.99);
  assert.notEqual(outcome.changes.expenses?.[1].id, 'e1');
});

test('adding stops at MAX_ROWS', () => {
  const parsed = ok(wrap({ expenses: [{ name: 'New', amount: 1 }] }));
  const current = data({ expenses: Array.from({ length: MAX_ROWS }, (_, i) => ({ id: 'x' + i, name: 'E' + i, type: 'Bill', amount: 1 })) });
  const review = buildReview(parsed, current);
  const outcome = applyImport(current, parsed, review, {}, ids);
  assert.equal(outcome.dropped, 1);
  assert.equal(outcome.changes.expenses, undefined);
});
