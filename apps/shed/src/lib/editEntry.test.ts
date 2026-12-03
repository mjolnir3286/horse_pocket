import assert from 'node:assert/strict';
import test from 'node:test';
import { applyEdit, formFromEntry, propagateFoodEdit } from './editEntry.ts';
import { emptyNutrients } from './nutrition.ts';
import type { FoodItem, LogEntry } from './storage.ts';

const entry: LogEntry = {
  id: 'e1',
  date: '2026-12-01',
  meal: 'lunch',
  foodId: 'f1',
  name: 'Granola bar',
  servings: 2,
  amountText: '2 servings',
  nutrients: { ...emptyNutrients(), calories: 380, protein: 6, carbs: 52, fat: 14 },
  createdAt: '2026-12-01T12:00:00.000Z',
};
const today = '2026-12-02';

test('the form starts from the entry and an untouched save changes nothing', () => {
  const form = formFromEntry(entry);
  assert.equal(form.nutrients.calories, '380');
  assert.equal(form.nutrients.sodium, '');
  const result = applyEdit(entry, form, today);
  assert.ok(result.ok);
  assert.deepEqual(result.entry, entry);
});

test('an edit updates the values and keeps id, food link, servings, and created time', () => {
  const form = formFromEntry(entry);
  form.name = '  Oat bar ';
  form.amountText = ' 1 bar ';
  form.nutrients.calories = '190,5';
  form.nutrients.sodium = '95';
  form.nutrients.protein = '';
  form.meal = 'snacks';
  form.date = '2026-11-30';
  const result = applyEdit(entry, form, today);
  assert.ok(result.ok);
  assert.equal(result.entry.name, 'Oat bar');
  assert.equal(result.entry.amountText, '1 bar');
  assert.equal(result.entry.nutrients.calories, 190.5);
  assert.equal(result.entry.nutrients.sodium, 95);
  assert.equal(result.entry.nutrients.protein, null);
  assert.equal(result.entry.meal, 'snacks');
  assert.equal(result.entry.date, '2026-11-30');
  assert.equal(result.entry.id, 'e1');
  assert.equal(result.entry.foodId, 'f1');
  assert.equal(result.entry.servings, 2);
  assert.equal(result.entry.createdAt, entry.createdAt);
});

test('a bad form is refused', () => {
  const base = () => formFromEntry(entry);
  const name = base();
  name.name = '   ';
  assert.deepEqual(applyEdit(entry, name, today), { ok: false, error: 'Give the food a name.', field: 'name' });

  const calories = base();
  calories.nutrients.calories = '';
  const noCalories = applyEdit(entry, calories, today);
  assert.ok(!noCalories.ok && noCalories.field === 'calories');

  const negative = base();
  negative.nutrients.fat = '-3';
  const bad = applyEdit(entry, negative, today);
  assert.ok(!bad.ok && bad.field === 'nutrients');

  for (const date of ['', '2026-13-40', '2026-02-30', '2026-12-03', 'tomorrow']) {
    const form = base();
    form.date = date;
    const result = applyEdit(entry, form, today);
    assert.ok(!result.ok && result.field === 'date', date);
  }
});

const food: FoodItem = {
  id: 'f1',
  name: 'Granola bar',
  servingSize: '1 bar',
  servingGrams: null,
  servingsPerContainer: null,
  per: { ...emptyNutrients(), calories: 190, protein: 3 },
  createdAt: '2026-11-01T00:00:00.000Z',
  lastUsedAt: '2026-12-01T12:00:00.000Z',
};
const other = (over: Partial<LogEntry>): LogEntry => ({
  ...entry,
  id: 'e2',
  date: '2026-11-20',
  meal: 'snack',
  servings: 1,
  amountText: '1 bar',
  nutrients: { ...emptyNutrients(), calories: 190, protein: 3 },
  ...over,
});

test('editing the totals updates the saved food per serving and every other entry, keeping amounts', () => {
  const after = { ...entry, nutrients: { ...emptyNutrients(), calories: 400, protein: 8 } };
  const byName = other({ id: 'e3', foodId: null, servings: 3, amountText: '3 bars' });
  const unrelated = other({ id: 'e4', foodId: 'f9', name: 'Apple' });
  const { foods, log } = propagateFoodEdit(entry, after, [food], [entry, other({}), byName, unrelated], { meal: 'snack', type: 'grain' });
  assert.equal(foods[0].per.calories, 200);
  assert.equal(foods[0].per.protein, 4);
  assert.deepEqual(foods[0].tags, { meal: 'snack', type: 'grain' });
  assert.equal(log[0].nutrients.calories, 400);
  assert.equal(log[1].nutrients.calories, 200);
  assert.equal(log[1].amountText, '1 bar');
  assert.equal(log[1].date, '2026-11-20');
  assert.equal(log[2].nutrients.calories, 600);
  assert.equal(log[2].servings, 3);
  assert.equal(log[2].foodId, 'f1');
  assert.equal(log[3], unrelated);
});

test('a rename reaches every entry without touching nutrients that were not edited', () => {
  const after = { ...entry, name: 'Oat bar' };
  const { foods, log } = propagateFoodEdit(entry, after, [food], [entry, other({ nutrients: { ...emptyNutrients(), calories: 185 } })]);
  assert.equal(foods[0].name, 'Oat bar');
  assert.equal(foods[0].per.calories, 190);
  assert.equal(log[1].name, 'Oat bar');
  assert.equal(log[1].nutrients.calories, 185);
});

test('with no saved food only the edited entry changes', () => {
  const after = { ...entry, nutrients: { ...emptyNutrients(), calories: 10 } };
  const second = other({});
  const result = propagateFoodEdit(entry, after, [], [entry, second]);
  assert.equal(result.log[0].nutrients.calories, 10);
  assert.equal(result.log[1], second);
});
