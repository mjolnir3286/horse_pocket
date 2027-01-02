import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanJournal, cleanJournalEntry, indexJournalByDate, PRESET_MEDICATION, PRESET_NOTE, presetTypes, type JournalEntry } from './journal.ts';
import { dayDots, entriesForDays, glance, monthGrid, periodDays, stepAnchor, toggleKind } from './journalView.ts';

const types = presetTypes();

const entry = (id: string, typeId: string, title: string, at: Date): JournalEntry => {
  const e = cleanJournalEntry({ id, typeId, title, at: at.toISOString(), values: typeId === PRESET_NOTE ? { 'preset-note-notes': 'x' } : {} }, types);
  assert.ok(e);
  return e;
};

test('periods: a day, a Sunday-first week, and the whole month', () => {
  assert.deepEqual(periodDays('day', '2026-12-02'), ['2026-12-02']);
  assert.deepEqual(periodDays('week', '2026-12-02'), ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
  const month = periodDays('month', '2026-02-14');
  assert.equal(month.length, 28);
});

test('stepping: by day, by week, and by month keeping the day where it fits', () => {
  assert.equal(stepAnchor('day', '2026-12-01', -1), '2026-11-30');
  assert.equal(stepAnchor('week', '2026-12-30', 1), '2027-01-06');
  assert.equal(stepAnchor('month', '2026-03-31', -1), '2026-02-28');
});

test('the month grid is rows of seven with blanks outside the month', () => {
  const rows = monthGrid('2026-12-10');
  assert.ok(rows.every((r) => r.length === 7));
  assert.deepEqual(rows[0].slice(0, 3), [null, null, '2026-12-01']);
});

test('entries for a period respect the type filter', () => {
  const entries = [
    entry('m', PRESET_MEDICATION, 'Ibuprofen', new Date(2026, 11, 1, 9)),
    entry('n', PRESET_NOTE, 'Note', new Date(2026, 11, 2, 12)),
  ];
  const index = indexJournalByDate(entries);
  const days = periodDays('week', '2026-12-02');
  assert.deepEqual(entriesForDays(index, days, [PRESET_MEDICATION, PRESET_NOTE]).map((e) => e.id), ['m', 'n']);
  assert.deepEqual(entriesForDays(index, days, [PRESET_NOTE]).map((e) => e.id), ['n']);
});

test('the last type switched on stays on', () => {
  assert.deepEqual(toggleKind([PRESET_MEDICATION, PRESET_NOTE], PRESET_NOTE), [PRESET_MEDICATION]);
  assert.deepEqual(toggleKind([PRESET_MEDICATION], PRESET_MEDICATION), [PRESET_MEDICATION]);
});

test('at a glance lists tracked titles only', () => {
  const migrated = cleanJournal({
    entries: [
      { id: 'a1', kind: 'medication', title: 'Ibuprofen', at: new Date(2026, 11, 1, 9).toISOString() },
      { id: 'a2', kind: 'medication', title: 'ibuprofen ', at: new Date(2026, 11, 3, 9).toISOString() },
      { id: 't', kind: 'thoughts', title: 'Calm', text: 'x', at: new Date(2026, 11, 2, 10).toISOString() },
    ],
  });
  const rows = glance(migrated.entries, migrated.entries, migrated.types, migrated.titleColors);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name.toLowerCase().trim(), 'ibuprofen');
  assert.equal(rows[0].count, 2);
});

test('calendar dots are one per type, or one per title when a tracked type is selected', () => {
  const migrated = cleanJournal({
    entries: [
      { id: 'a', kind: 'medication', title: 'Ibuprofen', at: new Date(2026, 11, 1, 9).toISOString() },
      { id: 'b', kind: 'medication', title: 'Zinc', at: new Date(2026, 11, 1, 10).toISOString() },
      { id: 'c', kind: 'note', title: 'Note', text: 'x', at: new Date(2026, 11, 1, 11).toISOString() },
    ],
  });
  const all = dayDots(migrated.entries, migrated.types, migrated.titleColors, migrated.filter);
  assert.equal(all.length, 2);
  const meds = migrated.entries.filter((e) => e.typeId === PRESET_MEDICATION);
  const titles = dayDots(meds, migrated.types, migrated.titleColors, [PRESET_MEDICATION]);
  assert.equal(titles.length, 2);
});
