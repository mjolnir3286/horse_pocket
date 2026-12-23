import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ALL_LISTS, MAX_LIST_NAME, addItemsToLists, cleanListName, createList, deleteList, removeItemsFromAllLists,
  removeItemsFromList, renameList, sanitizeLists, setListItemQuantity, visibleItemsForList, type NamedList,
} from '../src/core/namedLists.ts';
import { pruneSelected, toggleSelected } from '../src/core/selection.ts';

const lists: NamedList[] = [
  { id: 'date', name: 'Date night', itemIds: ['a', 'b'] },
  { id: 'kids', name: 'Kids', itemIds: ['b', 'c'] },
];

test('names are trimmed, collapsed, limited, and never blank', () => {
  assert.equal(cleanListName('  Date \n  night '), 'Date night');
  assert.equal(cleanListName('x'.repeat(200)).length, MAX_LIST_NAME);
  assert.equal(createList(lists, '   '), null);
});

test('create refuses duplicate names in a category, taken ids, and the All id', () => {
  assert.equal(createList(lists, ' date NIGHT '), null);
  assert.equal(createList(lists, 'New', { id: 'kids' }), null);
  assert.equal(createList(lists, 'New', { id: ALL_LISTS }), null);
  const meal = createList(lists, 'Date night', { category: 'dinner', itemIds: ['a', 'a'] });
  assert.ok(meal);
  assert.equal(meal.list.category, 'dinner');
  assert.deepEqual(meal.list.itemIds, ['a']);
  assert.equal(lists.length, 2, 'input untouched');
});

test('rename and delete; deleting a list only removes the list', () => {
  assert.equal(renameList(lists, 'date', '  Movie   night ')[0].name, 'Movie night');
  assert.equal(renameList(lists, 'date', 'kids')[0].name, 'Date night');
  assert.equal(renameList(lists, 'date', ' ')[0].name, 'Date night');
  assert.equal(renameList(lists, 'kids', 'KIDS')[1].name, 'KIDS');
  assert.deepEqual(deleteList(lists, 'date').map((l) => l.id), ['kids']);
});

test('adding is idempotent and deduplicated, across several lists', () => {
  const once = addItemsToLists(lists, ['date', 'kids', 'missing'], ['c', 'd', 'd']);
  assert.deepEqual(once[0].itemIds, ['a', 'b', 'c', 'd']);
  assert.deepEqual(once[1].itemIds, ['b', 'c', 'd']);
  assert.deepEqual(addItemsToLists(once, ['date', 'kids'], ['c', 'd']), once);
});

test('removal rule: kept while on another list, orphaned when on none', () => {
  const result = removeItemsFromList(lists, 'date', ['a', 'b', 'a', 'not-on-it']);
  assert.deepEqual(result.lists[0].itemIds, []);
  assert.deepEqual(result.lists[1].itemIds, ['b', 'c']);
  assert.deepEqual(result.orphanedItemIds, ['a']);
  assert.deepEqual(lists[0].itemIds, ['a', 'b'], 'the old arrays still work for Undo');
  assert.deepEqual(removeItemsFromList(lists, 'missing', ['a']).orphanedItemIds, []);
  assert.deepEqual(removeItemsFromList(lists, 'kids', ['a']).orphanedItemIds, [], 'an item not on that list is never orphaned');
});

test('All shows every item once; a list shows its items in list order', () => {
  const items = [{ id: 'c' }, { id: 'a' }, { id: 'b' }, { id: 'a' }];
  assert.deepEqual(visibleItemsForList(items, lists, ALL_LISTS).map((i) => i.id), ['c', 'a', 'b']);
  assert.deepEqual(visibleItemsForList(items, lists, 'date').map((i) => i.id), ['a', 'b']);
  assert.deepEqual(visibleItemsForList(items, lists, 'deleted').map((i) => i.id), ['c', 'a', 'b']);
  assert.deepEqual(visibleItemsForList([{ key: 'b' }], lists, 'date', (i) => i.key), [{ key: 'b' }]);
});

test('quantities follow their item', () => {
  const set = setListItemQuantity(lists, 'date', 'a', 1.5);
  assert.deepEqual(set[0].quantities, { a: 1.5 });
  assert.deepEqual(setListItemQuantity(set, 'date', 'a', 0)[0].quantities, {});
  assert.equal(setListItemQuantity(lists, 'date', 'zzz', 2)[0].quantities, undefined);
  assert.deepEqual(removeItemsFromAllLists(set, ['a'])[0], { id: 'date', name: 'Date night', itemIds: ['b'], quantities: {} });
});

test('sanitizeLists rebuilds from known fields', () => {
  const raw = [
    { id: 'x', name: ' A  list ', itemIds: ['a', 'a', 7, 'gone'], quantities: { a: 2, gone: 1, b: -1 }, extra: true },
    { id: 'x', name: 'repeat' },
    { id: ALL_LISTS, name: 'All' },
    { id: 'y', name: ' ' },
    'nope',
  ];
  assert.deepEqual(sanitizeLists(raw, { itemIds: ['a', 'b'] }), [{ id: 'x', name: 'A list', itemIds: ['a'], quantities: { a: 2 } }]);
  assert.deepEqual(sanitizeLists(raw, { categories: ['lunch'] }), []);
  assert.deepEqual(sanitizeLists(null), []);
});

test('selection toggles and prunes', () => {
  const one = toggleSelected(new Set(), 'a');
  assert.deepEqual([...toggleSelected(one, 'b')], ['a', 'b']);
  assert.equal(toggleSelected(one, 'a').size, 0);
  assert.equal(pruneSelected(one, ['a', 'b']), one);
  assert.equal(pruneSelected(one, ['b']).size, 0);
});
