import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { sceneFromSaved, serializeScene, type Scene } from './balloon.ts';
import type { Creation } from './data.ts';
import { captureCreation, restoreCreationAt } from './undo.ts';

const creation = (id: string): Creation => ({ id, name: id, savedAt: '2026-12-21T00:00:00.000Z', scene: { balloons: [], joins: [] } });
const ids = (list: readonly Creation[]) => list.map((c) => c.id).join('');

test('Undo puts a deleted saved creation back where it was', () => {
  const list = [creation('a'), creation('b'), creation('c')];
  const deleted = captureCreation(list, 'b')!;
  assert.equal(ids(restoreCreationAt(list.filter((c) => c.id !== 'b'), deleted.item, deleted.index)), 'abc');
  const last = captureCreation(list, 'c')!;
  assert.equal(ids(restoreCreationAt([creation('a')], last.item, last.index)), 'ac');
  assert.equal(ids(restoreCreationAt(list, deleted.item, deleted.index)), 'abc');
  assert.equal(captureCreation(list, 'nope'), null);
});

test('a cleared scene saved for Undo comes back the same, with its balloons and joins', () => {
  const scene: Scene = {
    balloons: [
      { id: 'b1', color: 'red', air: 0.5, nodes: [{ x: 10, y: 10 }, { x: 20, y: 10 }, { x: 20, y: 20 }], twists: [] },
      { id: 'b2', color: 'blue', air: 0.6, nodes: [{ x: 40, y: 10 }, { x: 50, y: 10 }, { x: 50, y: 20 }], twists: [1] },
    ],
    joins: [{ id: 'j1', a: { balloon: 'b1', node: 1 }, b: { balloon: 'b2', node: 0 }, twistA: true, twistB: false }],
  };
  const saved = serializeScene(scene);
  // Changing the live scene afterwards doesn't change the saved copy.
  scene.balloons.length = 0;
  scene.joins.length = 0;
  const restored = sceneFromSaved(saved);
  assert.deepEqual(restored.balloons.map((b) => b.id), ['b1', 'b2']);
  assert.deepEqual(restored.joins.map((j) => j.id), ['j1']);
  assert.deepEqual(restored.balloons[1].twists, [1]);
});

test('Clear balloons and deleting a saved creation offer Undo, and the app uses the shared chrome and toast (#417, #419)', () => {
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  assert.match(app, /<AppChrome/);
  assert.match(app, /<Toast toast=\{toast\}/);
  assert.match(app, /showToast\('Cleared balloons\.', \{/);
  assert.match(app, /showToast\('Deleted “' \+ deleted\.item\.name \+ '”\.', \{/);
  assert.doesNotMatch(app, /className="toast"/);
});
