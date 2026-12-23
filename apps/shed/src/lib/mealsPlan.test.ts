import assert from 'node:assert/strict';
import test from 'node:test';
import { createList, type NamedList } from '../../../../packages/shared/published/0.32.1/src/core/lists.ts';
import { emptyNutrients } from './nutrition.ts';
import { foodsNotInMeal, mealTotals, planItemsForMeal, planMealChoices } from './meals.ts';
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

test('planning a saved meal makes one plan item per food under the chosen slot, with the meal servings', () => {
  const m = meal('Oatmeal', 'breakfast', ['f1', 'f2'], { f1: 2 });
  const items = planItemsForMeal(m, foods, '2026-12-25', 'lunch');
  assert.deepEqual(items.map((i) => [i.name, i.date, i.meal, i.servings, i.nutrients.calories, i.amountText]), [
    ['Oats', '2026-12-25', 'lunch', 2, 300, '2 servings'],
    ['Milk', '2026-12-25', 'lunch', 1, 120, '1 serving'],
  ]);
});

test('planning a saved meal skips foods that are no longer saved', () => {
  const m = meal('Old', 'dinner', ['gone', 'f3']);
  assert.deepEqual(planItemsForMeal(m, foods, '2026-12-25', 'dinner').map((i) => i.foodId), ['f3']);
  assert.deepEqual(planItemsForMeal(meal('Empty', 'dinner', ['gone']), foods, '2026-12-25', 'dinner'), []);
});

test('meal totals use each food’s servings', () => {
  const totals = mealTotals(meal('Oatmeal', 'breakfast', ['f1', 'f2', 'gone'], { f1: 2 }), foods);
  assert.equal(totals.count, 2);
  assert.equal(totals.nutrients.calories, 420);
  assert.equal(totals.nutrients.protein, 6);
});

test('Plan’s meals list puts the slot’s meals first, then the others, by name, and filters by name', () => {
  const meals = [meal('zeta', 'lunch', []), meal('Alpha', 'lunch', []), meal('Brekky', 'breakfast', []), meal('Snacky', 'snacks', [])];
  const all = planMealChoices(meals, 'lunch', '');
  assert.deepEqual(all.inSlot.map((m) => m.name), ['Alpha', 'zeta']);
  assert.deepEqual(all.other.map((m) => m.name), ['Brekky', 'Snacky']);
  const found = planMealChoices(meals, 'lunch', 'a');
  assert.deepEqual(found.inSlot.map((m) => m.name), ['Alpha', 'zeta']);
  assert.deepEqual(found.other.map((m) => m.name), ['Snacky']);
});

test('the meal Add food picker lists saved foods not in the meal, most recently used first', () => {
  const m = meal('Oatmeal', 'breakfast', ['f1']);
  assert.deepEqual(foodsNotInMeal(m, foods, '').map((f) => f.id), ['f2', 'f3']);
  assert.deepEqual(foodsNotInMeal(m, foods, 'cafe').map((f) => f.id), ['f3']);
  assert.deepEqual(foodsNotInMeal(meal('All', 'breakfast', ['f1', 'f2', 'f3']), foods, ''), []);
});
