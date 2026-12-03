import assert from 'node:assert/strict';
import test from 'node:test';
import { CARDS_START_OPEN, foodRow, isCardOpen, journalCount, journalRow, showJournalCard } from './dayCards.ts';
import { cleanJournalEntry, lastTakenNote, type JournalEntry } from './journal.ts';
import { emptyNutrients } from './nutrition.ts';
import type { LogEntry } from './storage.ts';

const NOW = new Date(2026, 11, 2, 15, 0, 0);
const HOUR = 3_600_000;
const at = (msAgo: number) => new Date(NOW.getTime() - msAgo).toISOString();
const entry = (raw: Record<string, unknown>): JournalEntry => {
  const e = cleanJournalEntry(raw);
  assert.ok(e);
  return e;
};

test('day cards start collapsed, and a search opens them all', () => {
  assert.equal(CARDS_START_OPEN, false);
  for (const key of ['breakfast', 'lunch', 'dinner', 'snacks', 'journal'] as const) {
    assert.equal(isCardOpen({}, key, false), false);
    assert.equal(isCardOpen({ [key]: true }, key, false), true);
    assert.equal(isCardOpen({ [key]: false }, key, true), true);
  }
  assert.equal(isCardOpen({ lunch: true }, 'dinner', false), false);
});

test('the Journal card shows only when the Journal is on and the day has entries', () => {
  const e = entry({ id: 'a', kind: 'note', title: 'Hi', at: at(HOUR) });
  assert.equal(showJournalCard(true, [e]), true);
  assert.equal(showJournalCard(true, []), false);
  assert.equal(showJournalCard(false, [e]), false);
  assert.equal(journalCount(1), '1 entry');
  assert.equal(journalCount(3), '3 entries');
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
  assert.equal(foodRow({ ...food, nutrients: emptyNutrients() }).calories, '–');

  const med = entry({ id: 'm', kind: 'medication', title: 'Ibuprofen', dose: '200 mg', at: new Date(2026, 11, 2, 9, 5).toISOString() });
  const row = journalRow(med);
  assert.equal(row.title, 'Ibuprofen');
  assert.equal(row.medication, true);
  assert.deepEqual(Object.keys(row).sort(), ['medication', 'mood', 'time', 'title']); // a row is only a title and a time
  assert.equal(row.time, new Date(2026, 11, 2, 9, 5).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }));
  assert.doesNotMatch(row.time, /Dec|12\/02/);
  const untitled = entry({ id: 'n', kind: 'thoughts', title: '', text: 'x', mood: '🙂', at: at(HOUR) });
  assert.equal(journalRow(untitled).title, 'Thoughts');
  assert.equal(journalRow(untitled).mood, '🙂');
  assert.equal(journalRow(untitled).medication, false);
});

test('medication details note: "last taken" from the medication\'s latest entry, and none for other kinds', () => {
  const old = entry({ id: 'o', kind: 'medication', title: 'Ibuprofen', at: at(30 * HOUR) });
  const mid = entry({ id: 'm', kind: 'medication', title: 'ibuprofen', at: at(5 * HOUR) });
  const other = entry({ id: 'x', kind: 'medication', title: 'Allergy pill', at: at(HOUR) });
  const note = entry({ id: 'n', kind: 'note', title: 'Note', at: at(HOUR) });
  const all = [old, mid, other, note];
  assert.equal(lastTakenNote(mid, all, NOW), 'last taken 5 hours ago');
  assert.equal(lastTakenNote(old, all, NOW), 'last taken 5 hours ago');
  assert.equal(lastTakenNote(other, all, NOW), 'last taken 1 hour ago');
  assert.equal(lastTakenNote(note, all, NOW), null);
  const future = entry({ id: 'f', kind: 'medication', title: 'Ibuprofen', at: new Date(NOW.getTime() + 2 * HOUR).toISOString() });
  const futureNote = lastTakenNote(mid, [...all, future], NOW);
  assert.match(futureNote ?? '', /^last taken at /);
  // Old entries still get a note, even past the 30-day line.
  const ancient = entry({ id: 'a', kind: 'medication', title: 'Old med', at: at(40 * 24 * HOUR) });
  assert.equal(lastTakenNote(ancient, [ancient], NOW), 'last taken 40 days ago');
});
