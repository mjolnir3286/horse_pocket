import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCatalogFile, buildListFile, createList, parseSharedCatalogImport, parseSharedListImport, type NamedList } from '../../../../packages/shared/published/0.31.3/src/core/lists.ts';
import { readShedData } from './backup.ts';
import {
  MEAL_LIST_TYPE,
  MEAL_SLOTS,
  SAVED_FOODS_LIST_TYPE,
  cleanMeals,
  foodsInMeal,
  logEntriesForMeal,
  mealFile,
  mergeFoods,
  mergeImportedMeal,
  parseSharedFood,
  parseSharedMealFood,
  removeFoodsFromMeal,
  servingsIn,
  toSharedFood,
} from './meals.ts';
import type { FoodItem } from './storage.ts';

const food = (id: string, name: string, calories = 100, barcode?: string): FoodItem => ({
  id,
  name,
  servingSize: '1 cup',
  servingGrams: null,
  servingsPerContainer: null,
  per: { calories, protein: 5, carbs: null, fat: null, fiber: null, sugar: null, sodium: null } as FoodItem['per'],
  createdAt: '2026-12-01T00:00:00.000Z',
  lastUsedAt: '2026-12-01T00:00:00.000Z',
  ...(barcode ? { barcode } : {}),
});

const foods = [food('f1', 'Oats', 150), food('f2', 'Milk', 120, '012345678905'), food('f3', 'Banana', 90)];

function meal(name: string, slot: string, itemIds: string[], quantities?: Record<string, number>): NamedList {
  const made = createList([], name, { category: slot, itemIds })!;
  return quantities ? { ...made.list, quantities } : made.list;
}

test('meals are rebuilt from known fields, keep servings, drop missing foods, and put slotless meals in Snacks', () => {
  const raw = [
    { id: 'm1', name: 'Oatmeal', category: 'breakfast', itemIds: ['f1', 'f2', 'gone'], quantities: { f1: 2, gone: 3 } },
    { id: 'm2', name: 'Old', itemIds: ['f3'] },
    { id: 'm3', name: 'Bad slot', category: 'brunch', itemIds: [] },
  ];
  const meals = cleanMeals(raw, foods.map((f) => f.id));
  assert.deepEqual(meals.map((m) => [m.name, m.category, m.itemIds]), [
    ['Oatmeal', 'breakfast', ['f1', 'f2']],
    ['Old', 'snacks', ['f3']],
    ['Bad slot', 'snacks', []],
  ]);
  assert.equal(servingsIn(meals[0], 'f1'), 2);
  assert.equal(servingsIn(meals[0], 'f2'), 1);
  assert.deepEqual(cleanMeals(undefined, []), []);
});

test('logging a meal makes one entry per food under the meal slot, with its servings', () => {
  const m = meal('Oatmeal', 'breakfast', ['f1', 'f2'], { f1: 2 });
  const entries = logEntriesForMeal(m, foods, '2026-12-23', new Date('2026-12-23T12:00:00.000Z'));
  assert.deepEqual(entries.map((e) => [e.name, e.meal, e.date, e.servings, e.nutrients.calories]), [
    ['Oats', 'breakfast', '2026-12-23', 2, 300],
    ['Milk', 'breakfast', '2026-12-23', 1, 120],
  ]);
  assert.equal(entries[0].amountText, '2 servings');
  assert.equal(new Set(entries.map((e) => e.id)).size, 2);
});

test('taking foods out of a meal never deletes the saved foods', () => {
  const m = meal('Oatmeal', 'breakfast', ['f1', 'f2']);
  const next = removeFoodsFromMeal([m], m.id, ['f1']);
  assert.deepEqual(next[0].itemIds, ['f2']);
  assert.equal(foods.length, 3);
});

test('a meal file carries each food with its servings and merges into the same-named meal in its slot', () => {
  const m = meal('Oatmeal', 'breakfast', ['f1', 'f2'], { f2: 1.5 });
  const file = mealFile(m, foods, 'shed');
  const text = JSON.stringify(file);
  const parsed = parseSharedListImport(text, { app: 'shed', appName: 'Shed', listType: MEAL_LIST_TYPE, parseItem: parseSharedMealFood, categories: MEAL_SLOTS });
  assert.ok(parsed.ok);
  if (!parsed.ok) return;
  assert.equal(parsed.list.category, 'breakfast');
  assert.deepEqual(parsed.list.items.map((i) => [i.name, i.servings]), [['Oats', 1], ['Milk', 1.5]]);

  // On another device: Oats is saved under another id, Milk is missing.
  const theirs = [food('x1', 'oats')];
  const merged = mergeImportedMeal(theirs, [], parsed.list);
  assert.deepEqual(merged.foods.map((f) => f.name), ['Milk', 'oats']);
  assert.equal(merged.addedFoods.length, 1);
  const made = merged.meals[0];
  assert.deepEqual(made.itemIds, ['x1', merged.addedFoods[0].id]);
  assert.equal(servingsIn(made, merged.addedFoods[0].id), 1.5);
  assert.deepEqual(foodsInMeal(made, merged.foods).map((f) => f.name), ['oats', 'Milk']);

  // Importing again adds nothing new.
  const again = mergeImportedMeal(merged.foods, merged.meals, parsed.list);
  assert.equal(again.addedFoods.length, 0);
  assert.equal(again.meals.length, 1);
  assert.deepEqual(again.meals[0].itemIds, made.itemIds);
});

test('a saved foods file merges missing foods and leaves saved ones as they are', () => {
  const shared = buildCatalogFile({ app: 'shed', listType: SAVED_FOODS_LIST_TYPE, items: [toSharedFood(food('z', 'Banana', 999)), toSharedFood(food('y', 'Yogurt', 80))] });
  const parsed = parseSharedCatalogImport(JSON.stringify(shared), { app: 'shed', appName: 'Shed', listType: SAVED_FOODS_LIST_TYPE, parseItem: parseSharedFood });
  assert.ok(parsed.ok);
  if (!parsed.ok) return;
  const merged = mergeFoods(foods, parsed.items);
  assert.deepEqual(merged.added.map((f) => f.name), ['Yogurt']);
  assert.equal(merged.foods[0].name, 'Yogurt');
  assert.equal(merged.foods.find((f) => f.id === 'f3')?.per.calories, 90);
  // A meal file is not a saved foods file.
  const wrong = parseSharedCatalogImport(JSON.stringify(buildListFile({ app: 'shed', listType: MEAL_LIST_TYPE, name: 'x', items: [] })), { app: 'shed', appName: 'Shed', listType: SAVED_FOODS_LIST_TYPE, parseItem: parseSharedFood });
  assert.equal(wrong.ok, false);
});

test('backups carry meals, and older backups without meals still import', () => {
  const m = meal('Oatmeal', 'breakfast', ['f1']);
  const base = { profile: {}, foods, log: [], plan: [], water: {}, journal: {} };
  assert.deepEqual(readShedData(base)?.meals, []);
  const read = readShedData({ ...base, meals: [m] });
  assert.equal(read?.meals.length, 1);
  assert.equal(read?.meals[0].name, 'Oatmeal');
});
