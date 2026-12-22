import assert from 'node:assert/strict';
import test from 'node:test';
import { captureAt, captureWhere, restoreAt, restoreManyAt } from './undo.ts';

const ids = (list: { id: string }[]) => list.map((x) => x.id).join('');

test('Undo puts a deleted log, journal, plan, or saved food item back where it was', () => {
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const deleted = captureAt(list, 'b')!;
  assert.equal(ids(restoreAt(list.filter((x) => x.id !== 'b'), deleted.item, deleted.index)), 'abc');
  const last = captureAt(list, 'c')!;
  assert.equal(ids(restoreAt([{ id: 'a' }], last.item, last.index)), 'ac');
  assert.equal(ids(restoreAt(list, deleted.item, deleted.index)), 'abc');
  assert.equal(captureAt(list, 'nope'), null);
});

test('Undo puts back every planned item removed with the unlogged plan', () => {
  const plan = [
    { id: 'p1', date: '2026-12-18' },
    { id: 't1', date: '2026-12-21' },
    { id: 'p2', date: '2026-12-18' },
    { id: 't2', date: '2026-12-22' },
  ];
  const removed = captureWhere(plan, (e) => e.date < '2026-12-21');
  assert.deepEqual(removed.map((r) => r.item.id), ['p1', 'p2']);
  const after = plan.filter((e) => e.date >= '2026-12-21');
  assert.equal(ids(restoreManyAt(after, removed)), 'p1t1p2t2');
  assert.equal(ids(restoreManyAt(plan, removed)), 'p1t1p2t2');
});
