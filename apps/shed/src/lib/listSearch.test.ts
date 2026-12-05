import assert from 'node:assert/strict';
import test from 'node:test';
import { applyListQuery } from '../../../../packages/shared/published/0.10.0/src/ui/listQuery.ts';
import { emptyNutrients } from './nutrition.ts';
import { byNameQuery, savedFoodsQuery, suggestFoods } from './listSearch.ts';
import type { FoodItem, LogEntry } from './storage.ts';

const food = (id: string, name: string, lastUsedAt: string): FoodItem => ({
  id,
  name,
  servingSize: '1 serving',
  servingGrams: null,
  servingsPerContainer: null,
  per: { ...emptyNutrients(), calories: 100 },
  createdAt: '2026-01-01T00:00:00.000Z',
  lastUsedAt,
});

const entry = (id: string, name: string): LogEntry => ({
  id,
  date: '2026-12-02',
  meal: 'lunch',
  foodId: null,
  name,
  servings: 1,
  amountText: '1 serving',
  nutrients: { ...emptyNutrients(), calories: 200 },
  createdAt: '2026-12-02T12:00:00.000Z',
});

const names = <T extends { name: string }>(list: readonly T[]) => list.map((item) => item.name);

test('an empty query keeps every item and does not change order', () => {
  const list = [entry('a', 'Oatmeal'), entry('b', 'Granola bar')];
  assert.deepEqual(applyListQuery(list, byNameQuery('')), list);
  assert.deepEqual(applyListQuery(list, byNameQuery('   ')), list);
});

test('name match is case-insensitive and accent-insensitive', () => {
  const list = [entry('a', 'Café latte'), entry('b', 'Granola'), entry('c', 'CAFE mocha')];
  assert.deepEqual(names(applyListQuery(list, byNameQuery('cafe'))), ['Café latte', 'CAFE mocha']);
  assert.deepEqual(names(applyListQuery(list, byNameQuery('GRAN'))), ['Granola']);
});

test('a query with no matches returns an empty list', () => {
  const list = [entry('a', 'Oatmeal')];
  assert.deepEqual(applyListQuery(list, byNameQuery('pizza')), []);
});

test('saved foods stay in most-recently-used order after a search', () => {
  const foods = [
    food('old', 'Oat muffin', '2026-01-01T00:00:00.000Z'),
    food('new', 'Overnight oats', '2026-12-01T00:00:00.000Z'),
    food('mid', 'Soup', '2026-06-01T00:00:00.000Z'),
  ];
  assert.deepEqual(names(applyListQuery(foods, savedFoodsQuery(''))), ['Overnight oats', 'Soup', 'Oat muffin']);
  assert.deepEqual(names(applyListQuery(foods, savedFoodsQuery('oat'))), ['Overnight oats', 'Oat muffin']);
});

test('search matches a name, not the amount text', () => {
  const list = [entry('a', 'Toast')];
  list[0].amountText = '2 cups granola';
  assert.deepEqual(applyListQuery(list, byNameQuery('granola')), []);
  assert.deepEqual(names(applyListQuery(list, byNameQuery('toast'))), ['Toast']);
});

test('suggestions start at 3 letters, show at most 5, and rank by how often then how recently', () => {
  const foods = [
    food('a', 'Greek yogurt', '2026-12-01T00:00:00.000Z'),
    food('b', 'Greek salad', '2026-12-02T00:00:00.000Z'),
    food('c', 'Greek olives', '2026-11-01T00:00:00.000Z'),
    ...['d', 'e', 'f', 'g'].map((id) => food(id, `Greek ${id}`, '2026-10-01T00:00:00.000Z')),
  ];
  const log = ['a', 'a', 'c'].map((foodId, i) => ({ ...entry(`l${i}`, 'x'), foodId }));
  assert.deepEqual(suggestFoods(foods, log, 'gr'), []);
  assert.deepEqual(suggestFoods(foods, log, '  Gre '), suggestFoods(foods, log, 'gre'));
  const out = names(suggestFoods(foods, log, 'gre'));
  assert.equal(out.length, 5);
  assert.deepEqual(out.slice(0, 3), ['Greek yogurt', 'Greek olives', 'Greek salad']);
});

test('suggestions ignore case and accents', () => {
  const foods = [food('a', 'Crème brûlée', '2026-12-01T00:00:00.000Z')];
  assert.deepEqual(names(suggestFoods(foods, [], 'CREME')), ['Crème brûlée']);
});
