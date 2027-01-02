import assert from 'node:assert/strict';
import test from 'node:test';
import { readShedData } from './backup.ts';
import { cleanFood, type LogEntry } from './storage.ts';
import { cleanTags, firstMealByFood, resolveTags } from './tags.ts';
import { emptyNutrients } from './nutrition.ts';

test('stored tags keep the meal and ignore a stored food type', () => {
  assert.deepEqual(cleanTags({ meal: 'dinner', type: 'grain', extra: 1 }), { meal: 'dinner' });
  assert.equal(cleanTags({ meal: 'brunch', type: 'veggie' }), undefined);
  for (const bad of [null, 'x', 4, [], {}, { meal: 'snack' }, { type: 'dessert' }]) assert.equal(cleanTags(bad), undefined);
  const food = cleanFood({ name: 'Rice', tags: { meal: 'lunch', type: 'grain', x: 1 }, __proto__: { polluted: 1 } });
  assert.deepEqual(food?.tags, { meal: 'lunch' });
  assert.equal(cleanFood({ name: 'Old food' })?.tags, undefined);
});

test('a food with no meal tag gets its first logged meal, and a stored meal wins', () => {
  const log = (foodId: string, meal: LogEntry['meal'], createdAt: string) =>
    ({ id: createdAt, date: '2026-12-01', meal, foodId, name: 'x', servings: 1, amountText: '', nutrients: emptyNutrients(), createdAt }) as LogEntry;
  const first = firstMealByFood([log('a', 'dinner', '2026-12-02T18:00:00Z'), log('a', 'breakfast', '2026-12-01T08:00:00Z'), log('b', 'lunch', '2026-12-01T12:00:00Z')]);
  assert.equal(first.get('a'), 'breakfast');
  assert.deepEqual(resolveTags({ id: 'a' }, first), { meal: 'breakfast' });
  assert.deepEqual(resolveTags({ id: 'a', tags: { meal: 'lunch' } }, first), { meal: 'lunch' });
  assert.deepEqual(resolveTags({ id: 'none' }, first), { meal: 'snacks' });
});

test('backup keeps meal tags and ignores stored food types', () => {
  const data = readShedData({
    foods: [
      { id: 'a', name: 'Rice', tags: { meal: 'dinner', type: 'grain' } },
      { id: 'b', name: 'Odd', tags: { meal: 'brunch', type: 'dessert' } },
      { id: 'c', name: 'Old' },
    ],
  });
  assert.deepEqual(data?.foods.map((f) => f.tags), [{ meal: 'dinner' }, undefined, undefined]);
});
