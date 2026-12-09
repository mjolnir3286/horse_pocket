import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanJournalEntry, type JournalEntry, type JournalKind } from './journal.ts';
import {
  buildMedSuggestions,
  matchMedSuggestions,
  medMatchKey,
  medSuggestionCountText,
  MED_SUGGESTION_LIMIT,
} from './medSuggestions.ts';

const med = (id: string, title: string, dose: string, at: string, kind: JournalKind = 'medication'): JournalEntry => {
  const e = cleanJournalEntry({ id, kind, title, dose, at, text: kind === 'medication' ? '' : 'text' });
  assert.ok(e);
  return e;
};

const entries: JournalEntry[] = [
  med('1', 'Ibuprofen', '200 mg', '2026-12-01T08:00:00.000Z'),
  med('2', 'ibuprofen ', '400 mg', '2026-12-05T08:00:00.000Z'),
  med('3', 'Vitamin D', '1000 IU', '2026-12-02T08:00:00.000Z'),
  med('4', 'vitamin d', '2000 IU', '2026-12-06T08:00:00.000Z'),
  med('5', 'Vitamin D', '2000 IU', '2026-12-03T08:00:00.000Z'),
  med('6', 'AB', '1 tablet', '2026-12-04T08:00:00.000Z'),
  med('7', 'Aspirin', '81 mg', '2026-12-04T09:00:00.000Z'),
  med('8', 'Allergy pill', '', '2026-12-07T09:00:00.000Z'),
  med('9', 'A walk', '', '2026-12-07T09:00:00.000Z', 'note'),
  med('10', 'Anxiety thought', '', '2026-12-07T09:00:00.000Z', 'thoughts'),
];

test('suggestions start from the first typed letter, so a 2-letter name shows after one letter', () => {
  const all = buildMedSuggestions(entries);
  const names = matchMedSuggestions(all, 'a').map((s) => s.name);
  assert.ok(names.includes('AB'));
  assert.ok(names.includes('Aspirin'));
  assert.ok(names.includes('Allergy pill'));
  assert.deepEqual(matchMedSuggestions(all, ''), []);
  assert.deepEqual(matchMedSuggestions(all, '   '), []);
});

test('matching folds case and spaces and only matches the start of the name', () => {
  assert.equal(medMatchKey('  Vitamin   D '), 'vitamind');
  const all = buildMedSuggestions(entries);
  assert.deepEqual(matchMedSuggestions(all, 'VIT').map((s) => s.name), ['vitamin d']);
  assert.deepEqual(matchMedSuggestions(all, 'vitamin d').map((s) => s.name), []); // only exact match left
  assert.deepEqual(matchMedSuggestions(all, 'd'), []); // "Vitamin D" does not start with d
  assert.deepEqual(matchMedSuggestions(all, 'profen'), []);
});

test('only medications are suggested, grouped by folded name', () => {
  const all = buildMedSuggestions(entries);
  assert.deepEqual(all.map((s) => s.key).sort(), ['ab', 'allergypill', 'aspirin', 'ibuprofen', 'vitamind']);
});

test('most-logged first', () => {
  const all = buildMedSuggestions(entries);
  assert.deepEqual(all.slice(0, 2).map((s) => [s.name, s.count]), [
    ['vitamin d', 3],
    ['ibuprofen', 2],
  ]);
  // Ties: the one logged most recently comes first (Allergy pill on Dec 7, then AB and Aspirin on Dec 4).
  assert.deepEqual(all.slice(2).map((s) => s.name), ['Allergy pill', 'Aspirin', 'AB']);
});

test('picking a suggestion uses the name and dose of the most recent entry', () => {
  const all = buildMedSuggestions(entries);
  const ibu = all.find((s) => s.key === 'ibuprofen')!;
  assert.equal(ibu.name, 'ibuprofen');
  assert.equal(ibu.dose, '400 mg');
  const vit = all.find((s) => s.key === 'vitamind')!;
  assert.equal(vit.dose, '2000 IU');
  // The latest entry has no dose: the suggestion carries that empty dose rather than an older one.
  assert.equal(all.find((s) => s.key === 'allergypill')!.dose, '');
});

test('the list is capped at a handful', () => {
  const many = Array.from({ length: 10 }, (_, i) => med(`m${i}`, `Med ${String.fromCharCode(65 + i)}`, '', `2026-12-0${(i % 9) + 1}T00:00:00.000Z`));
  const all = buildMedSuggestions(many);
  assert.equal(MED_SUGGESTION_LIMIT, 6);
  assert.equal(matchMedSuggestions(all, 'm').length, 6);
  assert.equal(matchMedSuggestions(all, 'm', 3).length, 3);
});

test('screen reader count text', () => {
  assert.equal(medSuggestionCountText(0), '');
  assert.equal(medSuggestionCountText(1), '1 medication suggestion. Use the arrow keys to choose.');
  assert.equal(medSuggestionCountText(4), '4 medication suggestions. Use the arrow keys to choose.');
});
