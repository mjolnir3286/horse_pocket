import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY_DATA, MAX_CREATIONS, NAME_MAX_LENGTH, isUnlocked, nextLevelId, recordResult, sanitizeBackup, sanitizeCreations, sanitizeData, toBackup } from './data.ts';
import { LEVELS } from './levels.ts';

const scene = { balloons: [{ id: 'b1', color: 'red', air: 0.5, points: [1, 2, 3, 4, 5, 6], twists: [] }], joins: [] };

test('sanitizeData keeps known fields only and fixes bad values', () => {
  assert.deepEqual(sanitizeData({}), EMPTY_DATA);
  const d = sanitizeData({
    mode: 'challenge',
    levelId: 'dog',
    color: 'blue',
    progress: { dog: { best: 812.4, stars: 2, x: 1 }, nope: { best: 1, stars: 1 }, ['__proto__']: { best: 1 } },
    workspace: scene,
    extra: 1,
  });
  assert.ok(d);
  assert.equal(d.mode, 'challenge');
  assert.equal(d.levelId, 'dog');
  assert.equal(d.color, 'blue');
  assert.deepEqual(d.progress, { dog: { best: 812, stars: 2 } });
  assert.equal(d.workspace.balloons.length, 1);
  assert.equal(Object.getPrototypeOf(d.progress), Object.prototype);
  assert.deepEqual(sanitizeData({ mode: 'x', levelId: 'zzz', color: 'black' }), EMPTY_DATA);
  assert.equal(sanitizeData(null), null);
  assert.equal(sanitizeData([]), null);
});

test('sanitizeCreations keeps good creations, trims names and drops bad ones', () => {
  const list = sanitizeCreations([
    { id: 'c1', name: '  Dog ', savedAt: '2026-12-19T12:00:00Z', scene },
    { id: 'c1', name: 'Dup', savedAt: '2026-12-19T12:00:00Z', scene },
    { id: 'c2', name: '', savedAt: '2026-12-19T12:00:00Z', scene },
    { id: 'c3', name: 'Empty', savedAt: '2026-12-19T12:00:00Z', scene: { balloons: [] } },
    { id: 'c4', name: 'x'.repeat(99), savedAt: 'not a date', scene },
    { id: 'bad id!', name: 'A', savedAt: '2026-12-19T12:00:00Z', scene },
    { id: 'c5', name: 'y'.repeat(99), savedAt: '2026-12-19T12:00:00Z', scene },
  ]);
  assert.deepEqual(list.map((c) => c.id), ['c1', 'c5']);
  assert.equal(list[0].name, 'Dog');
  assert.equal(list[1].name.length, NAME_MAX_LENGTH);
  const many = Array.from({ length: MAX_CREATIONS + 5 }, (_, i) => ({ id: 'c' + i, name: 'N', savedAt: '2026-12-19T12:00:00Z', scene }));
  assert.equal(sanitizeCreations(many).length, MAX_CREATIONS);
  assert.deepEqual(sanitizeCreations('x'), []);
});

test('backups carry the fields and the creations, and come back the same', () => {
  const data = sanitizeData({ mode: 'creative', workspace: scene, progress: { snake: { best: 900, stars: 3 } } })!;
  const creations = sanitizeCreations([{ id: 'c1', name: 'Dog', savedAt: '2026-12-19T12:00:00.000Z', scene }]);
  const back = sanitizeBackup(JSON.parse(JSON.stringify(toBackup(data, creations))));
  assert.deepEqual(back, { data, creations });
  assert.equal(sanitizeBackup('nope'), null);
});

test('levels unlock one at a time, and results keep the best', () => {
  assert.equal(isUnlocked({}, 0), true);
  assert.equal(isUnlocked({}, 1), false);
  let { progress, newBest } = recordResult({}, LEVELS[0].id, 700, 1);
  assert.equal(newBest, true);
  assert.equal(isUnlocked(progress, 1), true);
  assert.equal(isUnlocked(progress, 2), false);
  ({ progress, newBest } = recordResult(progress, LEVELS[0].id, 500, 2));
  assert.equal(newBest, false);
  assert.deepEqual(progress[LEVELS[0].id], { best: 700, stars: 2 });
  assert.equal(nextLevelId(LEVELS[0].id), LEVELS[1].id);
  assert.equal(nextLevelId(LEVELS[LEVELS.length - 1].id), null);
});
