import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanJournalEntry, indexJournalByDate, type JournalEntry, type JournalKind } from './journal.ts';
import {
  colorClass,
  daySummaryText,
  entriesForDays,
  glance,
  MED_PALETTE_SIZE,
  medColorIndex,
  monthGrid,
  periodDays,
  stepAnchor,
  toggleKind,
} from './journalView.ts';

const entry = (id: string, kind: JournalKind, title: string, at: Date): JournalEntry => {
  const e = cleanJournalEntry({ id, kind, title, at: at.toISOString() });
  assert.ok(e);
  return e;
};

test('a medication keeps one color for its name, ignoring case and spaces, with no stored data', () => {
  assert.equal(medColorIndex('Ibuprofen'), medColorIndex('  ibuprofen '));
  const slots = new Set(['Ibuprofen', 'Allergy pill', 'Vitamin D', 'Metformin', 'Aspirin', 'Zinc'].map(medColorIndex));
  assert.ok(slots.size > 1);
  for (const s of slots) assert.ok(s >= 0 && s < MED_PALETTE_SIZE);
  assert.equal(colorClass({ kind: 'medication', title: 'Ibuprofen' }), `jr-med-${medColorIndex('ibuprofen')}`);
});

test('thoughts and notes have their own colors, outside the medication palette', () => {
  assert.equal(colorClass({ kind: 'thoughts', title: '' }), 'jr-thoughts');
  assert.equal(colorClass({ kind: 'note', title: '' }), 'jr-note');
});

test('periods: a day, a Sunday-first week, and the whole month', () => {
  assert.deepEqual(periodDays('day', '2026-12-02'), ['2026-12-02']);
  assert.deepEqual(periodDays('week', '2026-12-02'), ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
  const month = periodDays('month', '2026-02-14');
  assert.equal(month.length, 28);
  assert.equal(month[0], '2026-02-01');
  assert.equal(month[27], '2026-02-28');
});

test('stepping: by day, by week, and by month keeping the day where it fits', () => {
  assert.equal(stepAnchor('day', '2026-12-01', -1), '2026-11-30');
  assert.equal(stepAnchor('week', '2026-12-30', 1), '2027-01-06');
  assert.equal(stepAnchor('month', '2026-03-31', -1), '2026-02-28');
  assert.equal(stepAnchor('month', '2026-12-15', 1), '2027-01-15');
  assert.equal(stepAnchor('month', '2026-01-31', 2), '2026-03-31');
});

test('the month grid is rows of seven with blanks outside the month', () => {
  const rows = monthGrid('2026-12-10'); // Dec 1 2026 is a Tuesday
  assert.ok(rows.every((r) => r.length === 7));
  assert.deepEqual(rows[0].slice(0, 3), [null, null, '2026-12-01']);
  assert.equal(rows.flat().filter(Boolean).length, 31);
  assert.equal(rows.at(-1)!.at(-1), null);
});

test('entries for a period respect the type filter', () => {
  const entries = [
    entry('m', 'medication', 'Ibuprofen', new Date(2026, 11, 1, 9)),
    entry('t', 'thoughts', 'Calm', new Date(2026, 11, 1, 12)),
    entry('n', 'note', 'Note', new Date(2026, 11, 2, 12)),
    entry('x', 'note', 'Out', new Date(2026, 11, 20, 12)),
  ];
  const index = indexJournalByDate(entries);
  const days = periodDays('week', '2026-12-02');
  assert.deepEqual(entriesForDays(index, days, ['medication', 'thoughts', 'note']).map((e) => e.id), ['m', 't', 'n']);
  assert.deepEqual(entriesForDays(index, days, ['note']).map((e) => e.id), ['n']);
});

test('the last type switched on stays on', () => {
  assert.deepEqual(toggleKind(['medication', 'note'], 'note'), ['medication']);
  assert.deepEqual(toggleKind(['medication'], 'medication'), ['medication']);
  assert.deepEqual(toggleKind(['medication'], 'note'), ['medication', 'note']);
});

test('at a glance: a row per medication by name, most often first, last taken from any period', () => {
  const a1 = entry('a1', 'medication', 'Ibuprofen', new Date(2026, 11, 1, 9));
  const a2 = entry('a2', 'medication', 'ibuprofen ', new Date(2026, 11, 3, 9));
  const b = entry('b', 'medication', 'Allergy pill', new Date(2026, 11, 2, 9));
  const later = entry('later', 'medication', 'Ibuprofen', new Date(2026, 11, 9, 9));
  const t = entry('t', 'thoughts', 'Calm', new Date(2026, 11, 2, 10));
  const n1 = entry('n1', 'note', 'One', new Date(2026, 11, 2, 11));
  const n2 = entry('n2', 'note', 'Two', new Date(2026, 11, 2, 12));
  const out = glance([a1, a2, b, t, n1, n2], [a1, a2, b, t, n1, n2, later]);
  assert.deepEqual(out.medications.map((m) => [m.name, m.count, m.last.id]), [
    ['Ibuprofen', 2, 'later'],
    ['Allergy pill', 1, 'b'],
  ]);
  assert.equal(out.thoughts, 1);
  assert.equal(out.notes, 2);
  assert.deepEqual(glance([], [a1]), { medications: [], thoughts: 0, notes: 0 });
});

test('a day summary reads out each type for a screen reader', () => {
  const day = new Date(2026, 11, 2, 9);
  const list = [entry('a', 'medication', 'A', day), entry('b', 'medication', 'B', day), entry('c', 'note', 'C', day), entry('d', 'thoughts', 'D', day)];
  assert.equal(daySummaryText(list), '2 medication, 1 thought, 1 note');
  assert.equal(daySummaryText([]), '');
});
