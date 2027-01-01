import assert from 'node:assert/strict';
import test from 'node:test';
import { CARDS_START_OPEN, foodRow, isCardOpen, journalRow } from './dayCards.ts';
import { cleanJournalEntry, lastLoggedNote, presetTypes, PRESET_MEDICATION, PRESET_NOTE, type JournalEntry } from './journal.ts';
import { emptyNutrients } from './nutrition.ts';
import type { LogEntry } from './storage.ts';

const types = presetTypes();
const NOW = new Date(2026, 11, 2, 15, 0, 0);
const HOUR = 3_600_000;
const at = (msAgo: number) => new Date(NOW.getTime() - msAgo).toISOString();
const entry = (raw: Record<string, unknown>): JournalEntry => {
  const e = cleanJournalEntry(raw, types);
  assert.ok(e);
  return e;
};

test('meal cards start collapsed, and a search opens them all', () => {
  assert.equal(CARDS_START_OPEN, false);
  for (const key of ['breakfast', 'lunch', 'dinner', 'snacks'] as const) {
    assert.equal(isCardOpen({}, key, false), false);
    assert.equal(isCardOpen({ [key]: true }, key, false), true);
    assert.equal(isCardOpen({ [key]: false }, key, true), true);
  }
});

test('rows: a food is a name and calories, a journal entry is a title and a time', () => {
  const food: LogEntry = {
    id: 'f',
    date: '2026-12-02',
    meal: 'lunch',
    foodId: null,
    name: 'Granola bar',
    servings: 1,
    amountText: '1 bar',
    nutrients: { ...emptyNutrients(), calories: 1234.4 },
    createdAt: '2026-12-02T12:00:00.000Z',
  };
  assert.deepEqual(foodRow(food), { name: 'Granola bar', calories: (1234).toLocaleString() });
  const med = entry({ id: 'm', kind: 'medication', title: 'Ibuprofen', dose: '200 mg', at: new Date(2026, 11, 2, 9, 5).toISOString() });
  const row = journalRow(med, types.find((t) => t.id === PRESET_MEDICATION));
  assert.equal(row.title, 'Ibuprofen');
  assert.equal(row.preview, '200 mg');
  const untitled = entry({ id: 'n', kind: 'note', title: '', text: 'x', at: at(HOUR) });
  assert.equal(journalRow(untitled, types.find((t) => t.id === PRESET_NOTE)).title, 'Note');
});

test('tracked details note: last taken for Medication, from the latest matching title', () => {
  const old = entry({ id: 'o', kind: 'medication', title: 'Ibuprofen', at: at(30 * HOUR) });
  const mid = entry({ id: 'm', kind: 'medication', title: 'ibuprofen', at: at(5 * HOUR) });
  const type = types.find((t) => t.id === PRESET_MEDICATION);
  assert.equal(lastLoggedNote(mid, [old, mid], type, NOW), 'last taken 5 hours ago');
});
