import assert from 'node:assert/strict';
import test from 'node:test';
import { applyEdit, formFromEntry } from './editEntry.ts';
import { emptyNutrients } from './nutrition.ts';
import type { LogEntry } from './storage.ts';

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
