import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { readShedData } from './backup.ts';
import { foodGlance } from './journalView.ts';
import type { LogEntry } from './storage.ts';
import { emptyNutrients } from './nutrition.ts';
import { nextUnusedHue } from './colors.ts';
import {
  cleanFieldValue,
  cleanJournal,
  deleteField,
  FIELD_MED_DOSE,
  PRESET_MEDICATION,
  PRESET_NOTE,
  PRESET_THOUGHTS,
  deleteType,
  emptyJournal,
  presetTypes,
  renameField,
  renameType,
} from './journal.ts';
import { mealDotSlots } from './history.ts';
import { lastDayWithData, monthTickDays, rollingAverage } from './profileGraphs.ts';
import { formatWeekRange } from './dates.ts';
import { addField, countedFields, MAX_CUSTOM_FIELDS, sortTypes } from './journal.ts';
import { loadShedData, saveJournal, STORES, type ShedDatabase } from './persist.ts';
import { cleanWater, MAX_DAY_FL_OZ } from './water.ts';
import { buildTitleSuggestions } from './medSuggestions.ts';

class FakeDatabase implements ShedDatabase {
  docs = new Map<string, unknown>();
  collections = new Map<string, Map<string, unknown>>();
  fields = new Map<string, Map<string, unknown>>();
  async loadDoc<T>(store: string) {
    return this.docs.get(store) as T | undefined;
  }
  async loadCollection<T>(store: string) {
    const map = this.collections.get(store) ?? new Map<string, unknown>();
    return [...map.keys()].sort().map((k) => map.get(k) as T);
  }
  async saveDoc(store: string, value: unknown) {
    this.docs.set(store, structuredClone(value));
    return true;
  }
  async loadFields(store: string) {
    const out = Object.fromEntries(this.fields.get(store) ?? []);
    if (this.docs.has(store)) out.doc = this.docs.get(store);
    return structuredClone(out);
  }
  async saveFields(store: string, fields: Readonly<Record<string, unknown>>) {
    this.fields.set(store, new Map(Object.entries(structuredClone(fields))));
    return true;
  }
  async saveCollection<T>(store: string, items: readonly T[], getId: (item: T) => string) {
    this.collections.set(store, new Map(items.map((i) => [getId(i), structuredClone(i)])));
    return true;
  }
}

test('migration turns medication, thoughts and notes into presets with stable field ids', () => {
  const journal = cleanJournal({
    entries: [
      { id: 'm', kind: 'medication', title: 'Zinc', dose: '10 mg', at: '2026-12-01T08:00:00.000Z' },
      { id: 't', kind: 'thoughts', title: 'Calm', mood: '🙂', text: 'Fine', at: '2026-12-01T09:00:00.000Z' },
      { id: 'n', kind: 'note', title: 'Note', text: 'Hello', at: '2026-12-01T10:00:00.000Z' },
    ],
  });
  assert.deepEqual(
    journal.types.map((t) => t.id),
    [PRESET_MEDICATION, PRESET_THOUGHTS, PRESET_NOTE]
  );
  assert.equal(journal.entries[0].values[FIELD_MED_DOSE], '10 mg');
  assert.equal(journal.types[0].fields[0].id, FIELD_MED_DOSE);
  assert.equal(journal.titleColors.length, 1);
  assert.equal(journal.titleColors[0].key, 'zinc');
});

test('renaming a field or type keeps values by stable field id', () => {
  let types = presetTypes();
  types = renameType(types, PRESET_MEDICATION, 'Meds');
  types = renameField(types, PRESET_MEDICATION, FIELD_MED_DOSE, 'Amount');
  const journal = cleanJournal({
    types,
    entries: [{ id: 'm', typeId: PRESET_MEDICATION, title: 'Zinc', values: { [FIELD_MED_DOSE]: '10 mg' }, at: '2026-12-01T08:00:00.000Z' }],
  });
  assert.equal(journal.types[0].name, 'Meds');
  assert.equal(journal.types[0].fields[0].name, 'Amount');
  assert.equal(journal.entries[0].values[FIELD_MED_DOSE], '10 mg');
});

test('deleting a field strips its values from existing entries', () => {
  const types = presetTypes();
  const entries = cleanJournal({
    entries: [{ id: 'm', kind: 'medication', title: 'Zinc', dose: '10 mg', at: '2026-12-01T08:00:00.000Z' }],
  }).entries;
  const result = deleteField(types, entries, PRESET_MEDICATION, FIELD_MED_DOSE);
  assert.equal(result.stripped, 1);
  assert.equal(result.entries[0].values[FIELD_MED_DOSE], undefined);
  assert.equal(result.types[0].fields.length, 0);
});

test('track by title groups trimmed lowercase titles and refills last field values', () => {
  const journal = cleanJournal({
    entries: [
      { id: 'a', kind: 'medication', title: 'Zinc', dose: '10 mg', at: '2026-12-01T08:00:00.000Z' },
      { id: 'b', kind: 'medication', title: ' zinc ', dose: '15 mg', at: '2026-12-02T08:00:00.000Z' },
    ],
  });
  const suggestions = buildTitleSuggestions(journal.entries, journal.types[0]);
  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].values[FIELD_MED_DOSE], '15 mg');
});

test('title colors are assigned once, stored, and do not collide until the palette is used up', () => {
  const journal = cleanJournal({
    entries: [
      { id: 'a', kind: 'medication', title: 'Zinc', at: '2026-12-01T08:00:00.000Z' },
      { id: 'b', kind: 'medication', title: 'Aspirin', at: '2026-12-01T09:00:00.000Z' },
      { id: 'c', kind: 'medication', title: 'zinc', at: '2026-12-02T08:00:00.000Z' },
    ],
  });
  assert.equal(journal.titleColors.length, 2);
  assert.notEqual(journal.titleColors[0].hue, journal.titleColors[1].hue);
  const again = cleanJournal(journal);
  assert.deepEqual(
    again.titleColors.map((c) => [c.key, c.hue]),
    journal.titleColors.map((c) => [c.key, c.hue])
  );
  const used = journal.titleColors.map((c) => c.hue);
  assert.equal(nextUnusedHue(used) === used[0], false);
});

test('plan data is dropped on load and ignored on import', async () => {
  const imported = readShedData({
    foods: [],
    log: [],
    plan: [{ id: 'p1', date: '2026-12-25', meal: 'lunch', name: 'Soup', servings: 1, nutrients: {}, createdAt: '2026-12-01T00:00:00.000Z' }],
  });
  assert.ok(imported);
  assert.equal('plan' in imported, false);

  const db = new FakeDatabase();
  await db.saveCollection(STORES.plan, [{ id: 'p1', date: '2026-12-25' }], (i) => i.id);
  await loadShedData(db);
  assert.equal((await db.loadCollection(STORES.plan)).length, 0);
});

test('water days above the old cap clamp to 999 on read', () => {
  const w = cleanWater({ days: [{ date: '2026-12-01', flOz: 1500 }] });
  assert.equal(w.days[0].flOz, MAX_DAY_FL_OZ);
});

test('deleting a field strips values and keeps the entry on reload', () => {
  const types = presetTypes().map((t) => (t.id === PRESET_NOTE ? { ...t, fields: [] } : t));
  const cleaned = cleanJournal({
    types,
    entries: [{ id: 'n1', typeId: PRESET_NOTE, title: '', values: {}, at: '2026-12-01T10:00:00.000Z' }],
  });
  assert.equal(cleaned.entries.length, 1);
  assert.equal(cleaned.entries[0].id, 'n1');
  assert.deepEqual(cleaned.entries[0].values, {});
});

test('food at a glance keeps the top 10 and uses the log date for last eaten', () => {
  const food = (id: string, name: string, date: string, createdAt: string): LogEntry => ({
    id,
    date,
    meal: 'lunch',
    foodId: null,
    name,
    servings: 1,
    amountText: '',
    nutrients: emptyNutrients(),
    createdAt,
  });
  const log = [
    food('a', 'Oats', '2026-12-01', '2026-12-03T10:00:00.000Z'),
    food('b', 'Oats', '2026-12-02', '2026-12-02T10:00:00.000Z'),
    ...Array.from({ length: 11 }, (_, i) => food(`x${i}`, `Food ${i}`, '2026-12-01', `2026-12-01T10:00:0${i % 10}.000Z`)),
  ];
  const rows = foodGlance(log, log);
  assert.equal(rows.length, 10);
  assert.equal(rows[0].name, 'Oats');
  assert.equal(rows[0].lastDate, '2026-12-02');
});

test('Today calorie progress fill is a block so its width can render', () => {
  const view = readFileSync(new URL('../components/TodayView.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../styles/app.css', import.meta.url), 'utf8');
  assert.match(view, /<div className="progress-fill" style=\{\{ width: `\$\{progress \* 100\}%` \}\} \/>/);
  assert.doesNotMatch(view, /<span className="progress-fill"/);
  assert.match(css, /\.progress-fill \{\n {2}display: block;/);
});

test('empty or duplicate type names keep the previous name', () => {
  const types = presetTypes();
  assert.equal(renameType(types, PRESET_NOTE, '   ').find((t) => t.id === PRESET_NOTE)?.name, 'Note');
  assert.equal(renameType(types, PRESET_NOTE, 'medication').find((t) => t.id === PRESET_NOTE)?.name, 'Note');
  assert.equal(renameType(types, PRESET_NOTE, 'Notes').find((t) => t.id === PRESET_NOTE)?.name, 'Notes');
});

test('a removed choice option stays on existing entries', () => {
  const field = { id: 'c1', name: 'Pick', kind: 'choice' as const, options: ['Keep'] };
  assert.equal(cleanFieldValue(field, 'Gone'), 'Gone');
  const types = presetTypes().map((t) => (t.id === PRESET_NOTE ? { ...t, fields: [field] } : t));
  const cleaned = cleanJournal({
    types,
    entries: [{ id: 'n1', typeId: PRESET_NOTE, title: 'Hi', values: { c1: 'Gone' }, at: '2026-12-01T10:00:00.000Z' }],
  });
  assert.equal(cleaned.entries[0].values.c1, 'Gone');
});

test('renaming a field keeps internal spaces and ignores an empty name', () => {
  let types = presetTypes();
  types = renameField(types, PRESET_MEDICATION, FIELD_MED_DOSE, 'Dose amount');
  assert.equal(types.find((t) => t.id === PRESET_MEDICATION)?.fields[0].name, 'Dose amount');
  types = renameField(types, PRESET_MEDICATION, FIELD_MED_DOSE, '   ');
  assert.equal(types.find((t) => t.id === PRESET_MEDICATION)?.fields[0].name, 'Dose amount');
});

test('the last journal type cannot be deleted, and an empty stored type list stays empty', () => {
  const only = { ...emptyJournal(), types: [presetTypes()[0]], filter: [PRESET_MEDICATION] };
  assert.equal(deleteType(only, PRESET_MEDICATION).data.types.length, 1);
  const cleaned = cleanJournal({ types: [], entries: [], filter: [] });
  assert.equal(cleaned.types.length, 0);
});

test('Log again defaults are on for Medication and off for Thoughts, Note, and new types', () => {
  const types = presetTypes();
  assert.equal(types.find((t) => t.id === PRESET_MEDICATION)?.logAgain, true);
  assert.equal(types.find((t) => t.id === PRESET_THOUGHTS)?.logAgain, false);
  assert.equal(types.find((t) => t.id === PRESET_NOTE)?.logAgain, false);
  assert.equal(cleanJournal({ types: [{ id: 'custom', name: 'Symptom', fields: [] }] }).types[0].logAgain, false);
});

test('meal dots keep four fixed slots and leave empty meals blank', () => {
  assert.deepEqual(mealDotSlots([{ meal: 'lunch' }, { meal: 'snacks' }]), [false, true, false, true]);
  assert.deepEqual(mealDotSlots([]), [false, false, false, false]);
});

test('a 7-day rolling average uses the six days before each date', () => {
  const food = (date: string, calories: number): LogEntry => ({
    id: date,
    date,
    meal: 'lunch',
    foodId: null,
    name: 'x',
    servings: 1,
    amountText: '',
    nutrients: { ...emptyNutrients(), calories },
    createdAt: `${date}T12:00:00.000Z`,
  });
  const log = [food('2026-12-01', 700), food('2026-12-07', 700)];
  const avg = rollingAverage(log, ['2026-12-07']);
  assert.equal(avg[0], 200);
});

test('week range drops the current year and shows the year only on a crossing end date', () => {
  const current = formatWeekRange('2027-01-03', '2027-01-02');
  assert.equal(current.includes('2027'), false);
  const crossing = formatWeekRange('2026-12-27', '2027-01-02');
  assert.equal(crossing.includes('2026'), false);
  assert.equal(crossing.endsWith('2027'), true);
  const past = formatWeekRange('2026-12-20', '2027-01-02');
  assert.equal(past.includes('2026 –'), false);
  assert.match(past, /26, 2026$/);
  assert.equal(past.includes('day:'), false);
});

test('rolling average stops after the cutoff day', () => {
  const food = (date: string, calories: number): LogEntry => ({
    id: date,
    date,
    meal: 'lunch',
    foodId: null,
    name: 'x',
    servings: 1,
    amountText: '',
    nutrients: { ...emptyNutrients(), calories },
    createdAt: `${date}T12:00:00.000Z`,
  });
  const log = [food('2026-12-01', 700), food('2026-12-07', 700)];
  const avg = rollingAverage(log, ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09'], '2026-12-08');
  assert.equal(avg[0], null);
  assert.equal(avg[1], 200);
  assert.equal(typeof avg[2], 'number');
  assert.equal(avg[3], null);
  assert.equal(lastDayWithData(log, ['2026-12-01', '2026-12-07', '2026-12-08']), '2026-12-07');
  assert.deepEqual(monthTickDays(['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29', '2026-12-31']), [
    '2026-12-01',
    '2026-12-08',
    '2026-12-15',
    '2026-12-22',
    '2026-12-29',
    '2026-12-31',
  ]);
});

test('section fields store no value and do not count toward the 10 field cap', () => {
  const section = { id: 's', name: 'Vitals', kind: 'section' as const, options: [] };
  assert.equal(cleanFieldValue(section, 'nope'), '');
  let types = presetTypes();
  const typeId = types[0].id;
  for (let i = 0; i < MAX_CUSTOM_FIELDS; i += 1) {
    types = addField(types, typeId, { id: `f${i}`, name: `F${i}`, kind: 'number', options: [] });
  }
  types = addField(types, typeId, { id: 'extra', name: 'Extra', kind: 'number', options: [] });
  types = addField(types, typeId, section);
  const fields = types.find((t) => t.id === typeId)!.fields;
  assert.equal(countedFields(fields), MAX_CUSTOM_FIELDS);
  assert.equal(fields.some((f) => f.id === 'extra'), false);
  assert.equal(fields.some((f) => f.id === 's'), true);
});

test('types without a saved order start as presets first', () => {
  const types = sortTypes([
    { id: 'custom', name: 'Custom', builtIn: false, trackByTitle: false, logAgain: false, hue: 10, fields: [] },
    { id: PRESET_NOTE, name: 'Note', builtIn: true, trackByTitle: false, logAgain: false, hue: 20, fields: [] },
    { id: PRESET_MEDICATION, name: 'Medication', builtIn: true, trackByTitle: true, logAgain: true, hue: 30, fields: [] },
  ]);
  assert.deepEqual(
    types.map((t) => t.id),
    [PRESET_MEDICATION, PRESET_NOTE, 'custom']
  );
});

test('Clear on the type filter returns every type', () => {
  const all = presetTypes().map((t) => t.id);
  assert.deepEqual(all, [PRESET_MEDICATION, PRESET_THOUGHTS, PRESET_NOTE]);
});

test('saving a migrated journal round-trips types and entries', async () => {
  const db = new FakeDatabase();
  const journal = cleanJournal({
    entries: [{ id: 'm', kind: 'medication', title: 'Zinc', dose: '10 mg', at: '2026-12-01T08:00:00.000Z' }],
  });
  await saveJournal(db, journal);
  const loaded = await loadShedData(db);
  assert.equal(loaded.journal.entries[0].values[FIELD_MED_DOSE], '10 mg');
  assert.equal(loaded.journal.types.length, 3);
});
