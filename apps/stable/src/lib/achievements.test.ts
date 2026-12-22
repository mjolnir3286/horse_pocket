import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STABLE_ACHIEVEMENTS, achievementsFor } from './achievements.ts';

test('every rule returns known ids', () => {
  const ids = new Set(STABLE_ACHIEVEMENTS.map((a) => a.id));
  assert.equal(ids.size, STABLE_ACHIEVEMENTS.length);
  const all = [
    ...achievementsFor({ type: 'person-added', total: 12 }),
    ...achievementsFor({ type: 'linked' }),
    ...achievementsFor({ type: 'imported', count: 3, total: 10 }),
    ...achievementsFor({ type: 'checked-in' }),
    ...achievementsFor({ type: 'note-added' }),
    ...achievementsFor({ type: 'custom-date' }),
    ...achievementsFor({ type: 'notifications', permission: 'granted' }),
  ];
  for (const id of all) assert.ok(ids.has(id), id);
  assert.deepEqual(new Set(all), ids);
});

test('rules only fire for real actions', () => {
  assert.deepEqual(achievementsFor({ type: 'person-added', total: 1 }), ['first-in-the-stable']);
  assert.deepEqual(achievementsFor({ type: 'imported', count: 0, total: 0 }), []);
  assert.deepEqual(achievementsFor({ type: 'note-added' }), ['jotted-down']);
  assert.deepEqual(achievementsFor({ type: 'notifications', permission: 'denied' }), []);
});

test('hints are short and never start with "You"', () => {
  for (const a of STABLE_ACHIEVEMENTS) {
    assert.doesNotMatch(a.hint, /^You\b/);
    assert.ok(a.hint.endsWith('.'));
  }
});
