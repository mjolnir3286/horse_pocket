import assert from 'node:assert/strict';
import test from 'node:test';
import { createList, type NamedList } from '../../../../packages/shared/published/0.32.1/src/core/lists.ts';
import { emptyNutrients } from './nutrition.ts';
import { foodsNotInMeal, mealTotals } from './meals.ts';
import type { FoodItem } from './storage.ts';

const food = (id: string, name: string, calories: number, lastUsedAt = '2026-12-01T00:00:00.000Z'): FoodItem => ({
  id,
  name,
  servingSize: '1 serving',
  servingGrams: null,
  servingsPerContainer: null,
  per: { ...emptyNutrients(), calories, protein: 2 },
  createdAt: '2026-12-01T00:00:00.000Z',
  lastUsedAt,
});

const foods = [food('f1', 'Oats', 150), food('f2', 'Milk', 120, '2026-12-03T00:00:00.000Z'), food('f3', 'Café latte', 90, '2026-12-02T00:00:00.000Z')];

function meal(name: string, slot: string, itemIds: string[], quantities?: Record<string, number>): NamedList {
  const made = createList([], name, { category: slot, itemIds })!;
  return quantities ? { ...made.list, quantities } : made.list;
}

test('meal totals use each food’s servings', () => {
  const totals = mealTotals(meal('Oatmeal', 'breakfast', ['f1', 'f2', 'gone'], { f1: 2 }), foods);
  assert.equal(totals.count, 2);
  assert.equal(totals.nutrients.calories, 420);
  assert.equal(totals.nutrients.protein, 6);
});

test('the meal Add food picker lists saved foods not in the meal, most recently used first', () => {
  const m = meal('Oatmeal', 'breakfast', ['f1']);
  assert.deepEqual(foodsNotInMeal(m, foods, '').map((f) => f.id), ['f2', 'f3']);
  assert.deepEqual(foodsNotInMeal(m, foods, 'cafe').map((f) => f.id), ['f3']);
  assert.deepEqual(foodsNotInMeal(meal('All', 'breakfast', ['f1', 'f2', 'f3']), foods, ''), []);
});
