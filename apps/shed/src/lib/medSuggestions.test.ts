import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanJournalEntry, type JournalEntry, type JournalKind } from './journal.ts';
import {
  buildMedSuggestions,
  matchMedSuggestions,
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

test('matching uses medKey (case and outer spaces) and only matches the start of the name', () => {
  const all = buildMedSuggestions(entries);
  assert.deepEqual(matchMedSuggestions(all, '  VIT').map((s) => s.name), ['vitamin d']);
  assert.deepEqual(matchMedSuggestions(all, 'vitamin d').map((s) => s.name), []); // only exact match left
  assert.deepEqual(matchMedSuggestions(all, 'd'), []); // "Vitamin D" does not start with d
  assert.deepEqual(matchMedSuggestions(all, 'profen'), []);
});

test('only medications are suggested, grouped by medKey like At a glance and the colors', () => {
  const all = buildMedSuggestions([...entries, med('11', 'VitaminD', '500 IU', '2026-12-02T08:00:00.000Z')]);
  assert.deepEqual(all.map((s) => s.key).sort(), ['ab', 'allergy pill', 'aspirin', 'ibuprofen', 'vitamin d', 'vitamind']);
  // "Vitamin D" and "VitaminD" stay separate suggestions.
  assert.deepEqual(matchMedSuggestions(all, 'vitamin').map((s) => s.key).sort(), ['vitamin d', 'vitamind']);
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

test('picking a suggestion uses the name of the most recent entry and the most recent non-empty dose', () => {
  const all = buildMedSuggestions(entries);
  const ibu = all.find((s) => s.key === 'ibuprofen')!;
  assert.equal(ibu.name, 'ibuprofen');
  assert.equal(ibu.dose, '400 mg');
  const vit = all.find((s) => s.key === 'vitamin d')!;
  assert.equal(vit.dose, '2000 IU');
  assert.equal(all.find((s) => s.key === 'allergy pill')!.dose, '');

  // Ibuprofen logged at 400 mg, then later with no dose: picking it fills 400 mg.
  const ibuBlankLatest = buildMedSuggestions([
    med('a', 'Ibuprofen', '200 mg', '2026-12-01T08:00:00.000Z'),
    med('b', 'Ibuprofen', '400 mg', '2026-12-03T08:00:00.000Z'),
    med('c', 'Ibuprofen', '', '2026-12-06T08:00:00.000Z'),
  ]);
  assert.equal(ibuBlankLatest[0].dose, '400 mg');
  // Out of order input: the newest non-empty dose still wins.
  const zinc = buildMedSuggestions([
    med('d', 'Zinc', '', '2026-12-08T08:00:00.000Z'),
    med('e', 'Zinc', '15 mg', '2026-12-05T08:00:00.000Z'),
    med('f', 'Zinc', '10 mg', '2026-12-02T08:00:00.000Z'),
  ]);
  assert.equal(zinc[0].dose, '15 mg');
  // No entry has a dose: blank.
  assert.equal(buildMedSuggestions([med('g', 'Melatonin', '', '2026-12-02T08:00:00.000Z')])[0].dose, '');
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
