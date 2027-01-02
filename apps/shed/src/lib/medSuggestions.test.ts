import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanJournal, PRESET_MEDICATION } from './journal.ts';
import { buildTitleSuggestions, matchTitleSuggestions, medSuggestionCountText, MED_SUGGESTION_LIMIT } from './medSuggestions.ts';

const journal = cleanJournal({
  entries: [
    { id: '1', kind: 'medication', title: 'Ibuprofen', dose: '200 mg', at: '2026-12-01T08:00:00.000Z' },
    { id: '2', kind: 'medication', title: 'ibuprofen ', dose: '400 mg', at: '2026-12-05T08:00:00.000Z' },
    { id: '3', kind: 'medication', title: 'Vitamin D', dose: '1000 IU', at: '2026-12-02T08:00:00.000Z' },
    { id: '4', kind: 'medication', title: 'vitamin d', dose: '2000 IU', at: '2026-12-06T08:00:00.000Z' },
    { id: '5', kind: 'medication', title: 'Vitamin D', dose: '2000 IU', at: '2026-12-03T08:00:00.000Z' },
    { id: '6', kind: 'medication', title: 'AB', dose: '1 tablet', at: '2026-12-04T08:00:00.000Z' },
    { id: '7', kind: 'medication', title: 'Aspirin', dose: '81 mg', at: '2026-12-04T09:00:00.000Z' },
    { id: '8', kind: 'medication', title: 'Allergy pill', dose: '', at: '2026-12-07T09:00:00.000Z' },
    { id: '9', kind: 'note', title: 'A walk', text: 'x', at: '2026-12-07T09:00:00.000Z' },
  ],
});
const type = journal.types.find((t) => t.id === PRESET_MEDICATION)!;
const all = () => buildTitleSuggestions(journal.entries, type);

test('suggestions start from the first typed letter', () => {
  const names = matchTitleSuggestions(all(), 'a').map((s) => s.name);
  assert.ok(names.includes('AB'));
  assert.ok(names.includes('Aspirin'));
  assert.deepEqual(matchTitleSuggestions(all(), ''), []);
});

test('matching uses medKey and only matches the start of the name', () => {
  assert.deepEqual(matchTitleSuggestions(all(), '  VIT').map((s) => s.name), ['vitamin d']);
  assert.deepEqual(matchTitleSuggestions(all(), 'vitamin d'), []);
});

test('only tracked titles of that type are suggested', () => {
  assert.equal(all().some((s) => s.key === 'a walk'), false);
});

test('picking a suggestion uses the most recent field values', () => {
  const ibu = all().find((s) => s.key === 'ibuprofen')!;
  assert.equal(ibu.values['preset-medication-dose'], '400 mg');
});

test('the list is capped at a handful', () => {
  assert.equal(MED_SUGGESTION_LIMIT, 6);
  assert.equal(medSuggestionCountText(1), '1 title suggestion. Use the arrow keys to choose.');
});
