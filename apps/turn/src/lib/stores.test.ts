import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diffEntries, listFromRecords, recordSignature } from '../../../../packages/shared/published/0.29.1/src/core/recordDiff.ts';
import { sanitizeData, starterData, type AppData } from './data.ts';
import { DB_VERSION, STORES, joinData, splitData } from './stores.ts';

// Saved data shaped like a real person's Turn 0.4 document (#266).
const OLD_DOC = {
  wheel: ['Pizza', 'Tacos', 'Sushi', 'Burgers'],
  lists: [
    { id: '9f8e7d6c-5b4a', name: 'Dinner', entries: ['Pizza', 'Tacos', 'Sushi', 'Burgers'] },
    { id: 'starter-foods', name: 'Foods', entries: ['Pizza', 'Tacos', 'Pasta'] },
    { id: '0a1b2c3d-4e5f', name: 'Chores', entries: ['Dishes', 'Trash', 'Laundry'] },
  ],
  recent: ['Burgers', 'Sushi', 'Dishes'],
  settings: { vibrate: true },
  d20Crits: { successes: 3, failures: 1 },
};

function stored(split: Map<string, Map<string, unknown>>) {
  const entries = [...split.get(STORES.lists)!].sort(([a], [b]) => (a < b ? -1 : 1));
  return { lists: listFromRecords<unknown>(entries.map(([k]) => k), entries.map(([, v]) => v)), fields: Object.fromEntries(split.get(STORES.fields)!) };
}

test('the one-document data splits into per-record stores and loads back the same, in order', () => {
  const data = sanitizeData(OLD_DOC)!;
  const { lists, fields } = stored(splitData(data));
  assert.equal(recordSignature(joinData(lists, fields)), recordSignature(data));
  assert.deepEqual(joinData(lists, fields).lists.map((l) => l.name), ['Dinner', 'Foods', 'Chores']);
  assert.equal(DB_VERSION, 3);
});

test('an old backup imports the same way (data version unchanged)', () => {
  const data = sanitizeData(JSON.parse(JSON.stringify({ ...OLD_DOC, extra: 1 })))!;
  const { lists, fields } = stored(splitData(data));
  assert.equal(recordSignature(joinData(lists, fields)), recordSignature(sanitizeData(OLD_DOC)));
});

test('nothing saved starts with the starter lists; a saved empty wheel stays empty', () => {
  assert.deepEqual(joinData([], {}), starterData());
  const none: AppData = { ...sanitizeData(OLD_DOC)!, lists: [], wheel: [] };
  const { lists, fields } = stored(splitData(none));
  assert.deepEqual(joinData(lists, fields).lists, []);
  assert.deepEqual(joinData(lists, fields).wheel, []);
});

test('two tabs: one changes the wheel, the other renames a list; both are kept (#152)', () => {
  const db = new Map([...splitData(sanitizeData(OLD_DOC)!)].map(([s, e]) => [s, new Map(e)]));
  const sigs = () => new Map([...db].map(([s, e]) => [s, new Map([...e].map(([k, v]) => [k, recordSignature(v)]))]));
  const savedA = sigs();
  const savedB = sigs();
  const save = (saved: ReturnType<typeof sigs>, data: AppData) => {
    for (const [store, next] of splitData(data)) {
      const changes = diffEntries(saved.get(store)!, next);
      for (const { id, value } of changes.puts) db.get(store)!.set(id, value);
      for (const id of changes.deletes) db.get(store)!.delete(id);
    }
  };
  const base = sanitizeData(OLD_DOC)!;
  save(savedA, { ...base, wheel: ['Yes', 'No'] });
  save(savedB, { ...base, lists: base.lists.map((l) => (l.id === '0a1b2c3d-4e5f' ? { ...l, name: 'Jobs' } : l)) });
  const { lists, fields } = stored(db);
  const after = joinData(lists, fields);
  assert.deepEqual(after.wheel, ['Yes', 'No']);
  assert.equal(after.lists[2].name, 'Jobs');
});
