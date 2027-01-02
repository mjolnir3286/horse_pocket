import assert from 'node:assert/strict';
import test from 'node:test';
import { clearOwnKeys, createResetPlan } from '../../../../packages/shared/src/core/reset.ts';
import { DATA_VERSION, importSummary, readShedData } from './backup.ts';
import { shiftDay } from './dates.ts';
import { indexLogByDate, summarizeWeek } from './history.ts';
import {
  applyJournalForm,
  cleanJournal,
  cleanJournalEntry,
  emptyJournal,
  emptyJournalForm,
  FIELD_MED_DOSE,
  FIELD_THOUGHTS_MOOD,
  FIELD_THOUGHTS_NOTES,
  indexJournalByDate,
  lastTakenLabel,
  MOODS,
  PRESET_MEDICATION,
  PRESET_NOTE,
  PRESET_THOUGHTS,
  presetTypes,
} from './journal.ts';
import { emptyNutrients } from './nutrition.ts';
import { ADD_BUTTON_KEY, LEGACY_KEYS, type LogEntry } from './storage.ts';

const NOW = new Date(2026, 11, 2, 15, 0, 0);
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const food = (id: string, date: string, calories: number): LogEntry => ({
  id,
  date,
  meal: 'lunch',
  foodId: null,
  name: id,
  servings: 1,
  amountText: '1 serving',
  nutrients: { ...emptyNutrients(), calories },
  createdAt: `${date}T12:00:00.000Z`,
});

test('the Journal starts with the three presets and every type shown', () => {
  const empty = emptyJournal();
  assert.deepEqual(
    empty.types.map((t) => t.id),
    [PRESET_MEDICATION, PRESET_THOUGHTS, PRESET_NOTE]
  );
  assert.deepEqual(empty.filter, [PRESET_MEDICATION, PRESET_THOUGHTS, PRESET_NOTE]);
  assert.deepEqual(cleanJournal(null).types.map((t) => t.id), empty.types.map((t) => t.id));
});

test('the type filter keeps known types and never ends up empty', () => {
  assert.deepEqual(cleanJournal({ filter: [PRESET_NOTE, 'bogus', PRESET_MEDICATION] }).filter, [PRESET_NOTE, PRESET_MEDICATION]);
  assert.deepEqual(cleanJournal({ filter: [] }).filter, [PRESET_MEDICATION, PRESET_THOUGHTS, PRESET_NOTE]);
});

test('last taken label is relative time only, and a future time shows the time', () => {
  assert.equal(lastTakenLabel(ago(10_000), NOW), 'just now');
  assert.equal(lastTakenLabel(ago(25 * MIN), NOW), '25 min ago');
  assert.equal(lastTakenLabel(ago(HOUR + 5 * MIN), NOW), '1 hour ago');
  assert.equal(lastTakenLabel(ago(5 * HOUR + 59 * MIN), NOW), '5 hours ago');
  assert.equal(lastTakenLabel(ago(DAY), NOW), '1 day ago');
  assert.equal(lastTakenLabel(ago(3 * DAY + 2 * HOUR), NOW), '3 days ago');
  const future = lastTakenLabel(new Date(NOW.getTime() + 2 * HOUR).toISOString(), NOW);
  assert.match(future, /^at /);
});

test('day grouping: entries sit on their local day, oldest first', () => {
  const day = '2026-12-01';
  const a = cleanJournalEntry({ id: 'a', kind: 'note', title: 'Late', at: new Date(2026, 11, 1, 21, 30).toISOString() });
  const b = cleanJournalEntry({ id: 'b', kind: 'note', title: 'Early', at: new Date(2026, 11, 1, 8, 0).toISOString() });
  const c = cleanJournalEntry({ id: 'c', kind: 'note', title: 'Other day', at: new Date(2026, 11, 2, 8, 0).toISOString() });
  assert.ok(a && b && c);
  const index = indexJournalByDate([a, b, c]);
  assert.deepEqual(index.get(day)?.map((e) => e.id), ['b', 'a']);
});

test('journal entries never change calories', () => {
  const log = [food('lunch', '2026-12-01', 500)];
  const week = '2026-11-30';
  summarizeWeek(indexLogByDate(log), week);
  const data = readShedData({
    log,
    journal: { entries: [{ id: 'x', kind: 'medication', title: 'Med', at: ago(MIN), nutrients: { calories: 900 }, calories: 900 }] },
  });
  assert.ok(data);
  assert.equal(data.journal.entries.length, 1);
  assert.equal('nutrients' in data.journal.entries[0], false);
  const after = summarizeWeek(indexLogByDate(data.log), week);
  assert.equal(after.get('2026-12-01')?.kcal, 500);
  assert.equal(summarizeWeek(indexLogByDate([]), shiftDay(week, 0)).size, 0);
});

test('backup: old journal kinds migrate into presets and field values', () => {
  const entries = [
    { id: 'm1', kind: 'medication', title: ' Ibuprofen ', dose: '200 mg', at: ago(HOUR), text: 'ignored', mood: '😄', extra: 'x' },
    { id: 't1', kind: 'thoughts', title: 'Calm', at: ago(2 * HOUR), mood: MOODS[1].emoji, text: 'Fine day.' },
    { id: 't2', kind: 'thoughts', title: 'Bad mood value', at: ago(3 * HOUR), mood: '<script>' },
  ];
  const data = readShedData({ journal: { filter: ['note'], entries, injected: true } });
  assert.ok(data);
  assert.deepEqual(data.journal.filter, [PRESET_NOTE]);
  const [t2, t1, m1] = data.journal.entries;
  assert.equal(m1.title, 'Ibuprofen');
  assert.equal(m1.values[FIELD_MED_DOSE], '200 mg');
  assert.equal('extra' in m1, false);
  assert.equal(t1.values[FIELD_THOUGHTS_MOOD], MOODS[1].emoji);
  assert.equal(t1.values[FIELD_THOUGHTS_NOTES], 'Fine day.');
  assert.equal(t2.values[FIELD_THOUGHTS_MOOD], undefined);
  assert.match(importSummary(data, ''), /3 journal entries/);
  assert.equal(DATA_VERSION, 2);
});

test('backup: bad journal data is dropped, and old backups import with the Journal on', () => {
  assert.equal(readShedData({})?.journal.types.length, 3);
  const bad = [
    null,
    { kind: 'medication', title: 'No time' },
    { kind: 'medication', title: '', at: ago(MIN) },
    { kind: 'note', title: '', text: '   ', at: ago(MIN) },
    { kind: 'other', title: 'Unknown kind', at: ago(MIN) },
    { kind: 'note', title: 'Kept', at: ago(MIN), id: 'dup' },
    { kind: 'note', title: 'Duplicate id', at: ago(MIN), id: 'dup' },
  ];
  const cleaned = cleanJournal({ entries: bad });
  assert.deepEqual(cleaned.entries.map((e) => e.title), ['Kept']);
});

test('Reset clears the old journal key and the add button spot, and only Shed keys', () => {
  assert.equal(LEGACY_KEYS.journal, 'shed_journal_v1');
  const store = new Map<string, string>();
  const storage = {
    get length() {
      return store.size;
    },
    key: (i: number) => [...store.keys()][i] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  } as Storage;
  store.set(LEGACY_KEYS.journal, '{}');
  store.set(ADD_BUTTON_KEY, '{"x":1,"y":0}');
  store.set('couch_journal_v1', 'keep');
  clearOwnKeys(storage, createResetPlan({ appId: 'shed', basePath: '/horse_pocket/shed/' }).ownsKey);
  assert.equal(store.has(LEGACY_KEYS.journal), false);
  assert.equal(store.has(ADD_BUTTON_KEY), false);
  assert.equal(store.get('couch_journal_v1'), 'keep');
});

test('the form: tracked types need a title, others need a title or a field, and the time starts at now', () => {
  let n = 0;
  const id = () => `id${++n}`;
  const types = presetTypes();
  const blank = emptyJournalForm(PRESET_MEDICATION, NOW);
  assert.equal(blank.when, '2026-12-02T15:00');
  assert.equal(applyJournalForm(blank, null, id, types, NOW).ok, false);
  const ok = applyJournalForm({ ...blank, title: 'Ibuprofen', values: { [FIELD_MED_DOSE]: '200 mg' } }, null, id, types, NOW);
  assert.ok(ok.ok);
  assert.equal(ok.entry.values[FIELD_MED_DOSE], '200 mg');
  const note = emptyJournalForm(PRESET_NOTE, NOW);
  assert.equal(applyJournalForm(note, null, id, types, NOW).ok, false);
  assert.equal(applyJournalForm({ ...note, values: { 'preset-note-notes': 'Just text' } }, null, id, types, NOW).ok, true);
});
