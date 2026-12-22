import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diffEntries, listFromRecords, recordSignature } from '../../../../packages/shared/published/0.29.2/src/core/recordDiff.ts';
import { sanitizeData, type AppData } from './data.ts';
import { DB_VERSION, EVENTS_STORE, joinData, splitData } from './stores.ts';

// Saved data shaped like a real person's Stall 0.2 document (#266).
const OLD_DOC = {
  events: [
    { id: 'b7e2c1d0-1111-4aaa-8bbb-000000000001', title: 'Trash day', date: '2026-12-18', time: '07:00', endDate: '', endTime: '', repeat: { freq: 'weekly', interval: 1 }, location: '', notes: 'Recycling every other week', color: '#2f80ed' },
    { id: '0c0c0c0c-2222-4aaa-8bbb-000000000002', title: "Lily's recital", date: '2026-12-20', time: '18:30', endDate: '2026-12-20', endTime: '20:00', repeat: null, location: 'Middle school gym', notes: '', color: '#eb5757' },
    { id: 'a1a1a1a1-3333-4aaa-8bbb-000000000003', title: 'Drill weekend', date: '2027-01-09', time: '', endDate: '2027-01-11', endTime: '', repeat: { freq: 'monthly', interval: 1 }, location: 'Armory', notes: '', color: '#27ae60' },
  ],
};

function stored(split: Map<string, Map<string, unknown>>) {
  const entries = [...split.get(EVENTS_STORE)!].sort(([a], [b]) => (a < b ? -1 : 1));
  return listFromRecords<unknown>(entries.map(([k]) => k), entries.map(([, v]) => v));
}

test('the one-document events split into one record each and load back the same, in order', () => {
  const data = sanitizeData(OLD_DOC)!;
  assert.equal(data.events.length, 3);
  assert.equal(recordSignature(joinData(stored(splitData(data)))), recordSignature(data));
  assert.equal(DB_VERSION, 5);
});

test('an old backup imports the same way (data version unchanged)', () => {
  const data = sanitizeData(JSON.parse(JSON.stringify({ ...OLD_DOC, settings: { defaultReminder: 7 } })))!;
  assert.equal(recordSignature(joinData(stored(splitData(data)))), recordSignature(sanitizeData(OLD_DOC)));
});

test('two tabs edit different events: both edits are kept (#152)', () => {
  const db = new Map(splitData(sanitizeData(OLD_DOC)!).get(EVENTS_STORE)!);
  const sigs = () => new Map([...db].map(([k, v]) => [k, recordSignature(v)]));
  const savedA = sigs();
  const savedB = sigs();
  const save = (saved: Map<string, string>, data: AppData) => {
    const changes = diffEntries(saved, splitData(data).get(EVENTS_STORE)!);
    for (const { id, value } of changes.puts) db.set(id, value);
    for (const id of changes.deletes) db.delete(id);
  };
  const base = sanitizeData(OLD_DOC)!;
  save(savedA, { events: base.events.map((e, i) => (i === 0 ? { ...e, time: '06:30' } : e)) });
  save(savedB, { events: base.events.map((e, i) => (i === 2 ? { ...e, location: 'Fort' } : e)) });
  const after = joinData(stored(new Map([[EVENTS_STORE, db]])));
  assert.equal(after.events[0].time, '06:30');
  assert.equal(after.events[2].location, 'Fort');
});
