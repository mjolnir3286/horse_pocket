import assert from 'node:assert/strict';
import test from 'node:test';
import { FOOD_CACHE_KEY } from './foodCache.ts';
import { clearOwnKeys, createResetPlan } from '../../../../packages/shared/published/0.10.0/src/core/reset.ts';
import { APP_ID, BASE_PATH } from '../config/site.ts';

// Same options as SHED_RESET_PLAN in reset.ts, which pulls in the OCR module (and React) that node can't load here.
const SHED_RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH });

/** A localStorage stand-in. */
class MemStorage {
  data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  key(i: number) {
    return [...this.data.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

test('Reset app data clears the food search cache and the mock cache, but no other app\'s keys', () => {
  const s = new MemStorage();
  for (const k of [FOOD_CACHE_KEY, `${FOOD_CACHE_KEY}_mock`, 'shed_tab_v1', 'couch_x', 'loft_cache_v1', 'other']) s.setItem(k, '1');
  clearOwnKeys(s as unknown as Storage, SHED_RESET_PLAN.ownsKey);
  assert.deepEqual([...s.data.keys()].sort(), ['couch_x', 'loft_cache_v1', 'other']);
});
