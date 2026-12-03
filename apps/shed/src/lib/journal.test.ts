import assert from 'node:assert/strict';
import test from 'node:test';
import { clearOwnKeys, createResetPlan } from '../../../../packages/shared/src/core/reset.ts';
import { DATA_VERSION, importSummary, readShedData } from './backup.ts';
import { shiftDay } from './dates.ts';
import { historyBounds, indexLogByDate, summarizeWeek } from './history.ts';
import {
  applyJournalForm,
  cleanJournal,
  cleanJournalEntry,
  emptyJournal,
  emptyJournalForm,
  indexJournalByDate,
  LAST_TAKEN_DAYS,
  lastTaken,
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

test('the Journal is off by default and empty', () => {
  assert.deepEqual(emptyJournal(), { enabled: false, entries: [] });
  assert.equal(cleanJournal(null).enabled, false);
  assert.equal(cleanJournal({ entries: [] }).enabled, false);
  assert.equal(cleanJournal({ enabled: 'yes' }).enabled, false);
  assert.equal(cleanJournal({ enabled: true }).enabled, true);
});

test('last taken: the latest entry per medication, newest first, matched by name', () => {
  const entries = [
    med('a', 'Ibuprofen', ago(9 * HOUR)),
    med('b', 'ibuprofen ', ago(2 * HOUR)),
    med('c', 'Allergy pill', ago(30 * MIN)),
  ];
  const items = lastTaken(entries, NOW);
  assert.deepEqual(
    items.map((i) => i.entry.id),
    ['c', 'b']
  );
  assert.equal(items[1].name, 'ibuprofen');
});

test('last taken: a medication drops off 30 days after its last entry, and only the line changes', () => {
  assert.equal(LAST_TAKEN_DAYS, 30);
  const entries = [med('old', 'Old med', ago(30 * DAY)), med('edge', 'Edge med', ago(30 * DAY - MIN)), med('new', 'New med', ago(DAY))];
  assert.deepEqual(
    lastTaken(entries, NOW).map((i) => i.entry.id),
    ['new', 'edge']
  );
  // The dropped medication's entry is still in the data and still groups on its day.
  assert.equal(indexJournalByDate(entries).get(entries[0].date)?.includes(entries[0]), true);
  // A newer entry brings a medication back.
  const back = [...entries, med('again', 'Old med', ago(HOUR))];
  assert.deepEqual(lastTaken(back, NOW).map((i) => i.entry.id), ['again', 'new', 'edge']);
});

test('last taken: thoughts and notes never appear, and a future time counts as the latest', () => {
  const thought = cleanJournalEntry({ id: 't', kind: 'thoughts', title: 'Day', at: ago(MIN) });
  const note = cleanJournalEntry({ id: 'n', kind: 'note', title: 'Note', at: ago(MIN) });
  assert.ok(thought && note);
  const future = med('f', 'Ibuprofen', new Date(NOW.getTime() + 2 * HOUR).toISOString());
  const past = med('p', 'Ibuprofen', ago(3 * HOUR));
  assert.deepEqual(lastTaken([thought, note, past, future], NOW).map((i) => i.entry.id), ['f']);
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
  // The same day also holds food, and History can reach a day that only has a journal entry.
  const log = [food('lunch', day, 500)];
  assert.equal(historyBounds(indexLogByDate(log), '2026-12-02', index.keys()).minDay, day);
  const older = cleanJournalEntry({ id: 'o', kind: 'note', title: 'Older', at: new Date(2026, 10, 3, 9, 0).toISOString() });
  assert.ok(older);
  assert.equal(historyBounds(indexLogByDate(log), '2026-12-02', indexJournalByDate([older]).keys()).minDay, '2026-11-03');
});

test('journal entries never change calories', () => {
  const log = [food('lunch', '2026-12-01', 500)];
  const week = '2026-11-30';
  const before = summarizeWeek(indexLogByDate(log), week);
  // An imported entry that tries to carry calories keeps none of them.
  const data = readShedData({
    log,
    journal: { enabled: true, entries: [{ id: 'x', kind: 'medication', title: 'Med', at: ago(MIN), nutrients: { calories: 900 }, calories: 900 }] },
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
  const data = readShedData({ journal: { enabled: true, entries, injected: true } });
  assert.ok(data);
  assert.equal(data.journal.enabled, true);
  assert.deepEqual(Object.keys(data.journal).sort(), ['enabled', 'entries']);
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

test('backup: bad journal data is dropped, and old backups import with the Journal off', () => {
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
  const cleaned = cleanJournal({ enabled: true, entries: bad });
  assert.deepEqual(cleaned.entries.map((e) => e.title), ['Kept']);
  // Unsafe keys can't ride along: the result only ever has the known fields.
  const proto = JSON.parse('{"enabled":true,"entries":[{"kind":"note","title":"p","at":"2026-12-01T10:00:00Z","__proto__":{"polluted":1},"constructor":{"x":1}}]}');
  const out = cleanJournal(proto);
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.equal(Object.keys(out.entries[0]).includes('constructor'), false);
  // Long text is capped.
  const long = cleanJournalEntry({ kind: 'note', title: 'x'.repeat(500), text: 'y'.repeat(20000), at: ago(MIN) });
  assert.ok(long);
  assert.equal(long.title.length, 120);
  assert.equal(long.text.length, 5000);
});

test('Reset clears the journal key, and only Shed keys', () => {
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
  saveJournal({ enabled: true, entries: [entry] });
  store.set('couch_journal_v1', 'keep');
  assert.deepEqual(loadJournal().entries.map((e) => e.id), ['m']);
  assert.equal(loadJournal().enabled, true);
  clearOwnKeys(storage, createResetPlan({ appId: 'shed', basePath: '/horse_pocket/shed/' }).ownsKey);
  assert.equal(store.has(STORAGE_KEYS.journal), false);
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
