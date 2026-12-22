import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import type { SavedList } from './data.ts';
import { captureList, restoreListAt } from './undo.ts';

const list = (id: string): SavedList => ({ id, name: id, entries: ['x', 'y'] });
const ids = (lists: readonly SavedList[]) => lists.map((l) => l.id).join('');

test('Undo puts a deleted saved list back where it was', () => {
  const lists = [list('a'), list('b'), list('c')];
  const deleted = captureList(lists, 'b')!;
  assert.equal(ids(restoreListAt(lists.filter((l) => l.id !== 'b'), deleted.item, deleted.index)), 'abc');
  const last = captureList(lists, 'c')!;
  assert.equal(ids(restoreListAt([list('a')], last.item, last.index)), 'ac');
  assert.equal(ids(restoreListAt(lists, deleted.item, deleted.index)), 'abc');
  assert.equal(captureList(lists, 'nope'), null);
});

test('deleting a saved list, Clear entries and Clear dice offer Undo, and Turn uses the shared chrome and toast (#417, #419)', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const app = read('../App.tsx');
  const edit = read('../components/EditListSheet.tsx');
  assert.match(app, /<AppChrome/);
  assert.match(app, /<Toast toast=\{toast\}/);
  assert.match(app, /showToast\('Deleted “' \+ deleted\.item\.name \+ '”\.', \{/);
  assert.match(app, /showToast\('Cleared dice\.', \{/);
  assert.match(edit, /showToast\?\.\('Cleared entries\.', \{/);
  assert.doesNotMatch(app, /className="toast"/);
});
