import assert from 'node:assert/strict';
import test from 'node:test';
import { readShedData } from './backup.ts';
import { cleanFood, type LogEntry } from './storage.ts';
import { cleanTags, firstMealByFood, guessFoodType, resolveTags } from './tags.ts';
import { emptyNutrients, type Nutrients } from './nutrition.ts';

const per = (o: Partial<Nutrients>): Nutrients => ({ ...emptyNutrients(), ...o });

test('food type guess: protein, veggie and grain by their nutrition', () => {
  assert.equal(guessFoodType(per({ calories: 165, protein: 31, fat: 3.6, carbs: 0 })), 'protein'); // chicken breast
  assert.equal(guessFoodType(per({ calories: 35, protein: 2, carbs: 7, fiber: 3, sugar: 2, fat: 0.4 })), 'veggie'); // broccoli
  assert.equal(guessFoodType(per({ calories: 200, protein: 4, carbs: 44, fiber: 1, sugar: 0, fat: 0.4 })), 'grain'); // rice
});

test('food type guess: anything ambiguous or empty is a side', () => {
  assert.equal(guessFoodType(emptyNutrients()), 'side');
  assert.equal(guessFoodType(per({ calories: 250, carbs: 30, sugar: 25, fat: 12, protein: 3 })), 'side'); // dessert
  assert.equal(guessFoodType(per({ calories: 300, protein: 12, carbs: 20, fat: 20 })), 'side'); // under a third protein
  assert.equal(guessFoodType(per({ calories: 120, fat: 14 })), 'side'); // oil
});

test('stored tags are rebuilt from known values only', () => {
  assert.deepEqual(cleanTags({ meal: 'dinner', type: 'grain', extra: 1 }), { meal: 'dinner', type: 'grain' });
  assert.deepEqual(cleanTags({ meal: 'brunch', type: 'veggie' }), { type: 'veggie' });
  for (const bad of [null, 'x', 4, [], {}, { meal: 'snack' }, { type: 'dessert' }]) assert.equal(cleanTags(bad), undefined);
  const food = cleanFood({ name: 'Rice', tags: { meal: 'lunch', type: 'grain', x: 1 }, __proto__: { polluted: 1 } });
  assert.deepEqual(food?.tags, { meal: 'lunch', type: 'grain' });
  assert.equal(cleanFood({ name: 'Old food' })?.tags, undefined);
});

test('a food with no tags gets its first logged meal and a guessed type, and stored tags win', () => {
  const log = (foodId: string, meal: LogEntry['meal'], createdAt: string) =>
    ({ id: createdAt, date: '2026-12-01', meal, foodId, name: 'x', servings: 1, amountText: '', nutrients: emptyNutrients(), createdAt }) as LogEntry;
  const first = firstMealByFood([log('a', 'dinner', '2026-12-02T18:00:00Z'), log('a', 'breakfast', '2026-12-01T08:00:00Z'), log('b', 'lunch', '2026-12-01T12:00:00Z')]);
  assert.equal(first.get('a'), 'breakfast');
  const food = { id: 'a', per: per({ calories: 165, protein: 31 }) };
  assert.deepEqual(resolveTags(food, first), { meal: 'breakfast', type: 'protein' });
  assert.deepEqual(resolveTags({ ...food, tags: { type: 'side' } }, first), { meal: 'breakfast', type: 'side' });
  assert.deepEqual(resolveTags({ id: 'none', per: emptyNutrients() }, first), { meal: 'snacks', type: 'side' });
});

test('backup keeps tags on foods, drops unknown values, and takes older backups with none', () => {
  const data = readShedData({
    foods: [
      { id: 'a', name: 'Rice', tags: { meal: 'dinner', type: 'grain' } },
      { id: 'b', name: 'Odd', tags: { meal: 'brunch', type: 'dessert' } },
      { id: 'c', name: 'Old' },
    ],
  });
  assert.deepEqual(data?.foods.map((f) => f.tags), [{ meal: 'dinner', type: 'grain' }, undefined, undefined]);
});
