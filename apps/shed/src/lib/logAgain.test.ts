import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanJournalEntry } from './journal.ts';
import { foodForEntry, foodsWithLogged, journalFormAgain } from './logAgain.ts';
import { emptyNutrients } from './nutrition.ts';
import type { FoodItem, LogEntry } from './storage.ts';

const entry = (over: Partial<LogEntry> = {}): LogEntry => ({
  id: 'e1',
  date: '2026-12-01',
  meal: 'lunch',
  foodId: 'f1',
  name: 'Rice',
  servings: 2,
  amountText: '2 servings',
  nutrients: { ...emptyNutrients(), calories: 400, protein: 8 },
  createdAt: '2026-12-01T12:00:00.000Z',
  ...over,
});

const saved: FoodItem = {
  id: 'f1',
  name: 'Rice',
  servingSize: '1 cup',
  servingGrams: null,
  servingsPerContainer: null,
  per: { ...emptyNutrients(), calories: 200 },
  createdAt: '2026-11-01T00:00:00.000Z',
  lastUsedAt: '2026-11-01T00:00:00.000Z',
};

test('log again finds the saved food by id, then by name', () => {
  assert.equal(foodForEntry(entry(), [saved]), saved);
  assert.equal(foodForEntry(entry({ foodId: null }), [saved]), saved);
});

test('log again rebuilds a deleted food from the entry totals per serving', () => {
  const food = foodForEntry(entry(), []);
  assert.equal(food.name, 'Rice');
  assert.equal(food.per.calories, 200);
  assert.equal(food.per.protein, 4);
  assert.equal(food.per.fat, null);
});

test('log again on a journal entry keeps the content and sets the time to now', () => {
  const e = cleanJournalEntry({ id: 'j', kind: 'medication', title: 'Zinc', dose: '10 mg', at: new Date(2026, 10, 1, 8, 0).toISOString() });
  assert.ok(e);
  const form = journalFormAgain(e, new Date(2026, 11, 2, 9, 5));
  assert.equal(form.title, 'Zinc');
  assert.equal(form.values['preset-medication-dose'], '10 mg');
  assert.equal(form.when, '2026-12-02T09:05');
});

test('search foods add a deleted food once, from its newest entry, and skip saved ones', () => {
  const gone = (id: string, createdAt: string, calories: number) =>
    entry({ id, foodId: 'gone', name: 'Soup', servings: 1, createdAt, nutrients: { ...emptyNutrients(), calories } });
  const all = foodsWithLogged([saved], [entry(), gone('a', '2026-12-01T10:00:00.000Z', 100), gone('b', '2026-12-02T10:00:00.000Z', 120)]);
  assert.deepEqual(all.map((f) => f.name), ['Rice', 'Soup']);
  assert.equal(all[1].per.calories, 120);
});
