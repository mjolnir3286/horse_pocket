import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EMPTY_DATA,
  ENTRY_MAX_LENGTH,
  MAX_LISTS,
  cleanEntries,
  deleteList,
  renameList,
  rememberEntries,
  sanitizeData,
  sanitizeSettings,
  saveList,
  suggestEntries,
  type SavedList,
} from './data.ts';
import { MAX_ENTRIES } from './spinner.ts';

test('sanitizeData keeps known fields only and refuses non-objects', () => {
  const raw = JSON.parse(
    '{"wheel":["A","B"],"lists":[{"id":"l1","name":"Food","entries":["Pizza"],"extra":1}],"recent":["C"],"extra":true,"__proto__":{"x":1}}',
  );
  assert.deepEqual(sanitizeData(raw), {
    wheel: ['A', 'B'],
    lists: [{ id: 'l1', name: 'Food', entries: ['Pizza'] }],
    recent: ['C'],
    settings: { vibrate: true },
    d20Crits: { successes: 0, failures: 0 },
    slotStats: { pulls: 0, jackpots: 0 },
  });
  assert.equal(sanitizeData(null), null);
  assert.equal(sanitizeData([]), null);
  assert.equal(sanitizeData('x'), null);
  assert.deepEqual(sanitizeData({}), { wheel: [], lists: [], recent: [], settings: { vibrate: true }, d20Crits: { successes: 0, failures: 0 }, slotStats: { pulls: 0, jackpots: 0 } });
});

test('sanitizeData drops bad lists, repeated ids, and too many lists', () => {
  const lists = [
    { id: 'ok', name: 'Fine', entries: ['a'] },
    { id: 'ok', name: 'Same id', entries: ['a'] },
    { id: 'bad id!', name: 'x', entries: ['a'] },
    { id: 'empty', name: 'No entries', entries: [] },
    { id: 'noname', name: '  ', entries: ['a'] },
    'nope',
  ];
  assert.deepEqual(sanitizeData({ lists })?.lists.map((l) => l.id), ['ok']);
  const many = Array.from({ length: MAX_LISTS + 5 }, (_, i) => ({ id: `l${i}`, name: `L${i}`, entries: ['a'] }));
  assert.equal(sanitizeData({ lists: many })?.lists.length, MAX_LISTS);
});

test('cleanEntries trims, shortens, drops blanks and repeats, and caps the list', () => {
  assert.deepEqual(cleanEntries(['  Pizza ', 'pizza', '', 5, 'Tacos   night']), ['Pizza', 'Tacos night']);
  assert.equal(cleanEntries(['x'.repeat(ENTRY_MAX_LENGTH + 9)])[0].length, ENTRY_MAX_LENGTH);
  assert.equal(cleanEntries(Array.from({ length: 30 }, (_, i) => `e${i}`)).length, MAX_ENTRIES);
});

test('rememberEntries puts new entries first without repeats', () => {
  assert.deepEqual(rememberEntries(['B', 'C'], ['A', 'b']), ['A', 'b', 'C']);
});

test('suggestEntries matches earlier entries, starting matches first, skipping ones on the list', () => {
  const data = { recent: ['Tacos', 'Pasta', 'Pad thai'], lists: [{ id: 'l', name: 'L', entries: ['Spaghetti', 'Pizza'] }] };
  assert.deepEqual(suggestEntries('pa', data, []), ['Pasta', 'Pad thai', 'Spaghetti']);
  assert.deepEqual(suggestEntries('ta', data, ['Pasta']), ['Tacos']);
  assert.deepEqual(suggestEntries('p', data, []), ['Pasta', 'Pad thai', 'Pizza', 'Spaghetti']);
  assert.deepEqual(suggestEntries('  ', data, []), []);
  assert.deepEqual(suggestEntries('tacos', data, []), [], 'an exact match is not suggested back');
});

test('saveList adds a new list first, or replaces one with the same name', () => {
  const lists: SavedList[] = [{ id: 'a', name: 'Food', entries: ['x'] }];
  assert.deepEqual(saveList(lists, 'Games', ['Chess', 'Go'], 'b'), [
    { id: 'b', name: 'Games', entries: ['Chess', 'Go'] },
    lists[0],
  ]);
  assert.deepEqual(saveList(lists, 'food', ['y', 'z'], 'c'), [{ id: 'a', name: 'food', entries: ['y', 'z'] }]);
  assert.equal(saveList(lists, '  ', ['y'], 'c'), null);
  assert.equal(saveList(lists, 'New', [' '], 'c'), null);
});

test('renameList refuses an empty name or one another list uses; deleteList removes one', () => {
  const lists: SavedList[] = [
    { id: 'a', name: 'Food', entries: ['x'] },
    { id: 'b', name: 'Games', entries: ['y'] },
  ];
  assert.equal(renameList(lists, 'a', 'games'), null);
  assert.equal(renameList(lists, 'a', ' '), null);
  assert.equal(renameList(lists, 'a', 'Dinner')?.[0].name, 'Dinner');
  assert.equal(renameList(lists, 'a', 'FOOD')?.[0].name, 'FOOD');
  assert.deepEqual(deleteList(lists, 'a'), [lists[1]]);
});

test('vibration is on by default and sticky: only a real false turns it off', () => {
  assert.equal(EMPTY_DATA.settings.vibrate, true);
  assert.deepEqual(sanitizeSettings({ vibrate: false }), { vibrate: false });
  assert.deepEqual(sanitizeSettings({ vibrate: true }), { vibrate: true });
  for (const missing of [undefined, null, 'true', 1, [], { vibrate: 'yes' }, { vibrate: 1 }, {}]) {
    assert.deepEqual(sanitizeSettings(missing), { vibrate: true });
  }
  assert.deepEqual(sanitizeSettings({ vibrate: false, extra: 1 }), { vibrate: false });
  // A saved or imported choice, on or off, is kept; data without settings starts on.
  assert.equal(sanitizeData({ settings: { vibrate: false } })?.settings.vibrate, false);
  assert.equal(sanitizeData({ settings: { vibrate: true } })?.settings.vibrate, true);
  assert.equal(sanitizeData({ wheel: ['A'] })?.settings.vibrate, true);
});

test('starterData starts a first visit with Foods on the wheel and both starter lists (#246)', async () => {
  const { starterData, STARTER_LISTS } = await import('./data.ts');
  const data = starterData();
  assert.deepEqual(data.lists.map((l) => l.name), ['Foods', 'Odds/Evens']);
  assert.deepEqual(data.lists[0].entries.slice(0, 4), ['Pizza', 'Burgers', 'Pasta', 'Wings']);
  assert.deepEqual(data.lists[1].entries, ['Odd', 'Even']);
  assert.deepEqual(data.wheel, data.lists[0].entries);
  // Starter data survives sanitizing unchanged, and editing the result never changes the constants.
  assert.deepEqual(sanitizeData(JSON.parse(JSON.stringify(data))), data);
  data.wheel.push('x');
  data.lists[0].entries.push('x');
  assert.equal(STARTER_LISTS[0].entries.includes('x'), false);
});
