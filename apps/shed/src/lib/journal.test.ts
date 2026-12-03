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
  indexJournalByDate,
  lastTakenLabel,
  MOODS,
  type JournalEntry,
} from './journal.ts';
import { emptyNutrients } from './nutrition.ts';
import { loadJournal, saveJournal, STORAGE_KEYS, type LogEntry } from './storage.ts';

const NOW = new Date(2026, 11, 2, 15, 0, 0); // Wed 2026-12-02 3:00 PM local
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const med = (id: string, title: string, at: string): JournalEntry => {
  const e = cleanJournalEntry({ id, kind: 'medication', title, dose: '200 mg', at });
  assert.ok(e);
  return e;
};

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

test('the Journal starts empty with every type shown, and an old enabled switch is ignored', () => {
  assert.deepEqual(emptyJournal(), { filter: ['medication', 'thoughts', 'note'], entries: [] });
  assert.deepEqual(cleanJournal(null), emptyJournal());
  assert.deepEqual(cleanJournal({ enabled: false, entries: [] }), emptyJournal());
  assert.equal('enabled' in cleanJournal({ enabled: true }), false);
});

test('the type filter keeps known types in order, drops the rest, and never ends up empty', () => {
  assert.deepEqual(cleanJournal({ filter: ['note', 'bogus', 'medication', 'note'] }).filter, ['medication', 'note']);
  assert.deepEqual(cleanJournal({ filter: [] }).filter, ['medication', 'thoughts', 'note']);
  assert.deepEqual(cleanJournal({ filter: 'thoughts' }).filter, ['medication', 'thoughts', 'note']);
});

test('last taken label is relative time only, and a future time shows the time', () => {
  assert.equal(lastTakenLabel(ago(10_000), NOW), 'just now');
  assert.equal(lastTakenLabel(new Date(NOW.getTime() + 30_000).toISOString(), NOW), 'just now');
  assert.equal(lastTakenLabel(ago(25 * MIN), NOW), '25 min ago');
  assert.equal(lastTakenLabel(ago(HOUR + 5 * MIN), NOW), '1 hour ago');
  assert.equal(lastTakenLabel(ago(5 * HOUR + 59 * MIN), NOW), '5 hours ago');
  assert.equal(lastTakenLabel(ago(DAY), NOW), '1 day ago');
  assert.equal(lastTakenLabel(ago(3 * DAY + 2 * HOUR), NOW), '3 days ago');
  const future = lastTakenLabel(new Date(NOW.getTime() + 2 * HOUR).toISOString(), NOW);
  assert.match(future, /^at /);
  assert.doesNotMatch(future, /ago/);
});

test('day grouping: entries sit on their local day beside food, oldest first', () => {
  const day = '2026-12-01';
  const a = cleanJournalEntry({ id: 'a', kind: 'note', title: 'Late', at: new Date(2026, 11, 1, 21, 30).toISOString() });
  const b = cleanJournalEntry({ id: 'b', kind: 'note', title: 'Early', at: new Date(2026, 11, 1, 8, 0).toISOString() });
  const c = cleanJournalEntry({ id: 'c', kind: 'note', title: 'Other day', at: new Date(2026, 11, 2, 8, 0).toISOString() });
  assert.ok(a && b && c);
  assert.equal(a.date, day);
  const index = indexJournalByDate([a, b, c]);
  assert.deepEqual(index.get(day)?.map((e) => e.id), ['b', 'a']);
  assert.deepEqual(index.get('2026-12-02')?.map((e) => e.id), ['c']);
});

test('journal entries never change calories', () => {
  const log = [food('lunch', '2026-12-01', 500)];
  const week = '2026-11-30';
  const before = summarizeWeek(indexLogByDate(log), week);
  // An imported entry that tries to carry calories keeps none of them.
  const data = readShedData({
    log,
    journal: { entries: [{ id: 'x', kind: 'medication', title: 'Med', at: ago(MIN), nutrients: { calories: 900 }, calories: 900 }] },
  });
  assert.ok(data);
  assert.equal(data.journal.entries.length, 1);
  assert.equal('nutrients' in data.journal.entries[0], false);
  assert.equal('calories' in data.journal.entries[0], false);
  const after = summarizeWeek(indexLogByDate(data.log), week);
  assert.deepEqual([...after], [...before]);
  assert.equal(after.get('2026-12-01')?.kcal, 500);
  assert.equal(summarizeWeek(indexLogByDate([]), shiftDay(week, 0)).size, 0);
});

test('backup: the journal is exported, imported, and rebuilt from known fields', () => {
  const entries = [
    { id: 'm1', kind: 'medication', title: ' Ibuprofen ', dose: '200 mg', at: ago(HOUR), text: 'ignored', mood: '😄', extra: 'x' },
    { id: 't1', kind: 'thoughts', title: 'Calm', at: ago(2 * HOUR), mood: MOODS[1].emoji, text: 'Fine day.' },
    { id: 't2', kind: 'thoughts', title: 'Bad mood value', at: ago(3 * HOUR), mood: '<script>' },
  ];
  const data = readShedData({ journal: { filter: ['note'], entries, injected: true } });
  assert.ok(data);
  assert.deepEqual(data.journal.filter, ['note']);
  assert.deepEqual(Object.keys(data.journal).sort(), ['entries', 'filter']);
  const [t2, t1, m1] = data.journal.entries; // oldest first
  assert.equal(m1.title, 'Ibuprofen');
  assert.equal(m1.dose, '200 mg');
  assert.equal(m1.text, '');
  assert.equal(m1.mood, '');
  assert.equal('extra' in m1, false);
  assert.equal(t1.mood, MOODS[1].emoji);
  assert.equal(t2.mood, '');
  assert.match(importSummary(data, ''), /3 journal entries/);
  assert.equal(DATA_VERSION, 1);
});

test('backup: bad journal data is dropped, and old backups import with the Journal on', () => {
  assert.deepEqual(readShedData({})?.journal, emptyJournal());
  assert.deepEqual(readShedData({ journal: 'nope' })?.journal, emptyJournal());
  assert.deepEqual(readShedData({ journal: { entries: 'nope' } })?.journal, emptyJournal());
  const bad = [
    null,
    5,
    'x',
    [],
    { kind: 'medication', title: 'No time' },
    { kind: 'medication', title: 'Bad time', at: 'not a date' },
    { kind: 'medication', title: '', at: ago(MIN) },
    { kind: 'note', title: '', text: '   ', at: ago(MIN) },
    { kind: 'other', title: 'Unknown kind', at: ago(MIN) },
    { kind: 'note', title: 'Kept', at: ago(MIN), id: 'dup' },
    { kind: 'note', title: 'Duplicate id', at: ago(MIN), id: 'dup' },
  ];
  const cleaned = cleanJournal({ entries: bad });
  assert.deepEqual(cleaned.entries.map((e) => e.title), ['Kept']);
  // Unsafe keys can't ride along: the result only ever has the known fields.
  const proto = JSON.parse('{"entries":[{"kind":"note","title":"p","at":"2026-12-01T10:00:00Z","__proto__":{"polluted":1},"constructor":{"x":1}}]}');
  const out = cleanJournal(proto);
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.equal(Object.keys(out.entries[0]).includes('constructor'), false);
  // Long text is capped.
  const long = cleanJournalEntry({ kind: 'note', title: 'x'.repeat(500), text: 'y'.repeat(20000), at: ago(MIN) });
  assert.ok(long);
  assert.equal(long.title.length, 120);
  assert.equal(long.text.length, 5000);
});

test('Reset clears the journal and the add button spot, and only Shed keys', () => {
  assert.equal(STORAGE_KEYS.journal, 'shed_journal_v1');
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
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  const entry = med('m', 'Ibuprofen', ago(HOUR));
  saveJournal({ ...emptyJournal(), filter: ['note'], entries: [entry] });
  store.set(STORAGE_KEYS.addButton, '{"x":1,"y":0}');
  store.set('couch_journal_v1', 'keep');
  assert.deepEqual(loadJournal().entries.map((e) => e.id), ['m']);
  assert.deepEqual(loadJournal().filter, ['note']);
  clearOwnKeys(storage, createResetPlan({ appId: 'shed', basePath: '/horse_pocket/shed/' }).ownsKey);
  assert.equal(store.has(STORAGE_KEYS.journal), false);
  assert.equal(store.has(STORAGE_KEYS.addButton), false);
  assert.equal(store.get('couch_journal_v1'), 'keep');
  assert.deepEqual(loadJournal(), emptyJournal());
});

test('the form: medication needs a name, others need a title or text, and the time starts at now', () => {
  let n = 0;
  const id = () => `id${++n}`;
  const blank = emptyJournalForm('medication', NOW);
  assert.equal(blank.when, '2026-12-02T15:00');
  assert.equal(applyJournalForm(blank, null, id, NOW).ok, false);
  const ok = applyJournalForm({ ...blank, title: 'Ibuprofen', dose: '200 mg' }, null, id, NOW);
  assert.ok(ok.ok);
  assert.equal(ok.entry.date, '2026-12-02');
  assert.equal(ok.entry.dose, '200 mg');
  assert.equal(applyJournalForm({ ...blank, kind: 'note' }, null, id, NOW).ok, false);
  assert.equal(applyJournalForm({ ...blank, kind: 'note', text: 'Just text' }, null, id, NOW).ok, true);
  assert.equal(applyJournalForm({ ...blank, title: 'x', when: '' }, null, id, NOW).ok, false);
  // Editing keeps the id and creation time, and the day follows the new time.
  const moved = applyJournalForm({ ...blank, title: 'Ibuprofen', when: '2026-11-30T09:15' }, ok.entry, id, NOW);
  assert.ok(moved.ok);
  assert.equal(moved.entry.id, ok.entry.id);
  assert.equal(moved.entry.createdAt, ok.entry.createdAt);
  assert.equal(moved.entry.date, '2026-11-30');
});
