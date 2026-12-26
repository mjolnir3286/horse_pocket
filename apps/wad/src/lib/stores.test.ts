import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diffEntries, listFromRecords, recordSignature } from '../../../../packages/shared/published/0.29.2/src/core/recordDiff.ts';
import { emptyData, sanitizeData, type AppData } from './data.ts';
import { DATABASE_VERSION, STORES, joinData, splitData } from './stores.ts';

// Saved data shaped like a real person's Wad 0.5 document (#266).
const OLD_DOC = {
  timeframe: 'biweekly',
  incomeRows: [
    { id: '8c1f6a2e-4b1d-4f0e-9a51-2d7c1e9b0a11', name: 'Army base pay', category: 'Payroll', amount: 4123.5, timeframe: 'monthly', hoursPerWeek: 40 },
    { id: '1d2e3f40-aaaa-4bbb-8ccc-000000000002', name: 'Weekend shifts', category: 'Freelance', amount: 22, timeframe: 'hourly', hoursPerWeek: 12 },
    { id: 'f0000000-0000-4000-8000-000000000003', name: 'BAH', category: 'Benefits', amount: 1890, timeframe: 'monthly', hoursPerWeek: 0 },
  ],
  taxes: [
    { id: 'federal', name: 'Federal Income', mode: 'percent', value: 12 },
    { id: 'state', name: 'State Income', mode: 'dollar', value: 0 },
    { id: 'social-security', name: 'Social Security', mode: 'percent', value: 6.2 },
    { id: 'medicare', name: 'Medicare', mode: 'percent', value: 1.45 },
    { id: '5b5b5b5b-0000-4000-8000-00000000000a', name: 'SGLI', mode: 'dollar', value: 31 },
  ],
  expenses: [
    { id: 'e1', name: 'Mortgage', type: 'Bill', amount: 812.25 },
    { id: 'e0', name: 'Netflix', type: 'Subscription', amount: 7.75 },
    { id: 'e2', name: 'Kids soccer', type: 'Kids & Sports', amount: 40 },
    { id: 'e3', name: 'Groceries', type: 'Food', amount: 300 },
  ],
  plan: {
    savingsGoal: { goal: 15000, contribution: 250, freq: 'biweekly', rate: 4.1 },
    compoundInterest: { principal: 5000, rate: 5, compFreq: 'monthly', years: 10 },
    investmentReturn: { initial: 1000, monthly: 200, rate: 7, years: 30, inflation: 0 },
    payoff: { mode: 'term', balance: 0, apr: 0, term: 0, termUnit: 'years', extra: 0, payment: 0 },
  },
};

/** What the database hands back: records ordered by key, not by place. */
function storedParts(split: Map<string, Map<string, unknown>>) {
  const list = (store: string) => {
    const entries = [...split.get(store)!].sort(([a], [b]) => (a < b ? -1 : 1));
    return listFromRecords<unknown>(entries.map(([k]) => k), entries.map(([, v]) => v));
  };
  return {
    incomeRows: list(STORES.income),
    taxes: list(STORES.taxes),
    expenses: list(STORES.expenses),
    fields: Object.fromEntries(split.get(STORES.fields)!),
  };
}

test('the one-document data splits into per-record stores and loads back the same, in order', () => {
  const data = sanitizeData(OLD_DOC)!;
  assert.deepEqual(data, OLD_DOC, 'the fixture is already clean');
  const split = splitData(data);
  assert.equal(split.get(STORES.income)!.size, 3);
  assert.equal(split.get(STORES.taxes)!.size, 5);
  assert.equal(split.get(STORES.expenses)!.size, 4);
  assert.deepEqual([...split.get(STORES.fields)!.keys()], ['timeframe', 'plan']);
  assert.equal(recordSignature(joinData(storedParts(split))), recordSignature(data));
  assert.equal(DATABASE_VERSION, 3);
});

test('an old backup imports the same way: same shape, no data version change', () => {
  // Backups hold the app data as before (data version 1), so a pre-split backup is read unchanged.
  const backupData = JSON.parse(JSON.stringify({ ...OLD_DOC, unknownField: 'dropped' }));
  const data = sanitizeData(backupData)!;
  assert.equal(recordSignature(joinData(storedParts(splitData(data)))), recordSignature(sanitizeData(OLD_DOC)));
});

test('nothing saved gives the starting data; all rows deleted stays empty', () => {
  assert.deepEqual(joinData({ incomeRows: [], taxes: [], expenses: [], fields: {} }).taxes.length, emptyData().taxes.length);
  const none: AppData = { ...sanitizeData(OLD_DOC)!, incomeRows: [], taxes: [], expenses: [] };
  const back = joinData(storedParts(splitData(none)));
  assert.deepEqual([back.incomeRows, back.taxes, back.expenses], [[], [], []]);
});

test('two tabs with the same data edit different rows: both edits are kept (#152)', () => {
  const start = splitData(sanitizeData(OLD_DOC)!);
  const db = new Map([...start].map(([store, entries]) => [store, new Map(entries)]));
  const signatures = (store: string) => new Map([...db.get(store)!].map(([k, v]) => [k, recordSignature(v)]));
  const tabA = sanitizeData(OLD_DOC)!;
  const tabB = sanitizeData(OLD_DOC)!;
  const savedA = signatures(STORES.expenses);
  const savedB = signatures(STORES.expenses);
  const save = (saved: Map<string, string>, data: AppData) => {
    const next = splitData(data).get(STORES.expenses)!;
    const changes = diffEntries(saved, next);
    for (const { id, value } of changes.puts) db.get(STORES.expenses)!.set(id, value);
    for (const id of changes.deletes) db.get(STORES.expenses)!.delete(id);
  };
  // Tab A renames Mortgage and deletes Netflix. Tab B, still on the old copy, raises Groceries.
  save(savedA, { ...tabA, expenses: tabA.expenses.filter((e) => e.id !== 'e0').map((e) => (e.id === 'e1' ? { ...e, name: 'Rent' } : e)) });
  save(savedB, { ...tabB, expenses: tabB.expenses.map((e) => (e.id === 'e3' ? { ...e, amount: 350 } : e)) });
  const after = storedParts(db).expenses as { id: string; name: string; amount: number }[];
  assert.deepEqual(after.map((e) => e.id), ['e1', 'e2', 'e3']);
  assert.equal(after[0].name, 'Rent');
  assert.equal(after[2].amount, 350);
});
