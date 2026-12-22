import assert from 'node:assert/strict';
import { test } from 'node:test';
import { captureAt, restoreAt } from './undo.ts';

test('Undo puts a deleted note, highlight, or bookmark back where it was', () => {
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const deleted = captureAt(list, 'b')!;
  assert.deepEqual(restoreAt(list.filter((x) => x.id !== 'b'), deleted.item, deleted.index), list);
  const last = captureAt(list, 'c')!;
  assert.deepEqual(restoreAt([{ id: 'a' }], last.item, last.index), [{ id: 'a' }, { id: 'c' }]);
  assert.deepEqual(restoreAt(list, deleted.item, deleted.index), list);
  assert.equal(captureAt(list, 'nope'), null);
});
