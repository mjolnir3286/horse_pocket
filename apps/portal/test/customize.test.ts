import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PORTAL_PREFS_KEY,
  defaultOrder,
  isCustomized,
  loadPreferences,
  moveAppId,
  resolveAppOrder,
  savePreferences,
  stepAppId,
} from '../src/customize.ts';

const SAMPLE_APPS = [
  { id: 'wad', name: 'Wad' },
  { id: 'couch', name: 'Couch' },
  { id: 'bleat', name: 'Bleat' },
  { id: 'turn', name: 'Turn' },
  { id: 'shed', name: 'Shed' },
  { id: 'loft', name: 'Loft' },
  { id: 'stall', name: 'Stall' },
];

function makeMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

test('defaultOrder sorts alphabetically by app name', () => {
  assert.deepEqual(defaultOrder(SAMPLE_APPS), ['bleat', 'couch', 'loft', 'shed', 'stall', 'turn', 'wad']);
});

test('resolveAppOrder returns alphabetical order when no custom order is saved', () => {
  assert.deepEqual(
    resolveAppOrder(SAMPLE_APPS, null).map((a) => a.id),
    ['bleat', 'couch', 'loft', 'shed', 'stall', 'turn', 'wad']
  );
});

test('resolveAppOrder respects custom order, drops removed apps, deduplicates, and appends new apps alphabetically', () => {
  const saved = ['wad', 'removed-app', 'couch', 'wad', 'shed'];
  assert.deepEqual(
    resolveAppOrder(SAMPLE_APPS, saved).map((a) => a.id),
    ['wad', 'couch', 'shed', 'bleat', 'loft', 'stall', 'turn']
  );
});

test('moveAppId moves an app to another app slot', () => {
  const order = ['bleat', 'couch', 'loft', 'shed'];
  assert.deepEqual(moveAppId(order, 'shed', 'couch'), ['bleat', 'shed', 'couch', 'loft']);
  assert.deepEqual(moveAppId(order, 'bleat', 'loft'), ['couch', 'loft', 'bleat', 'shed']);
  assert.deepEqual(moveAppId(order, 'couch', 'couch'), order);
});

test('stepAppId shifts an app one slot left or right and stops at bounds', () => {
  const order = ['bleat', 'couch', 'loft'];
  assert.deepEqual(stepAppId(order, 'couch', -1), ['couch', 'bleat', 'loft']);
  assert.deepEqual(stepAppId(order, 'couch', 1), ['bleat', 'loft', 'couch']);
  assert.deepEqual(stepAppId(order, 'bleat', -1), order);
  assert.deepEqual(stepAppId(order, 'loft', 1), order);
});

test('isCustomized detects size or order changes and treats alphabetical order as default', () => {
  const alpha = defaultOrder(SAMPLE_APPS);
  assert.equal(isCustomized(SAMPLE_APPS, { order: null, size: 'normal' }), false);
  assert.equal(isCustomized(SAMPLE_APPS, { order: alpha, size: 'normal' }), false);
  assert.equal(isCustomized(SAMPLE_APPS, { order: null, size: 'compact' }), true);
  assert.equal(isCustomized(SAMPLE_APPS, { order: ['wad', 'bleat'], size: 'normal' }), true);
});

test('loadPreferences and savePreferences round-trip and clean up on reset', () => {
  const storage = makeMemoryStorage();
  assert.deepEqual(loadPreferences(storage), { order: null, size: 'normal' });

  savePreferences({ order: ['wad', 'couch'], size: 'compact' }, storage);
  assert.deepEqual(loadPreferences(storage), { order: ['wad', 'couch'], size: 'compact' });

  // Reset removes the key cleanly.
  savePreferences({ order: null, size: 'normal' }, storage);
  assert.equal(storage.getItem(PORTAL_PREFS_KEY), null);
  assert.deepEqual(loadPreferences(storage), { order: null, size: 'normal' });

  // Corrupt JSON falls back safely.
  storage.setItem(PORTAL_PREFS_KEY, '{not-json');
  assert.deepEqual(loadPreferences(storage), { order: null, size: 'normal' });
});
