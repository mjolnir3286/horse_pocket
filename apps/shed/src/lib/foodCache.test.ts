import assert from 'node:assert/strict';
import test from 'node:test';
import { cacheGet, cacheSet, dropLegacyFoodCache, CACHE_MAX_BYTES, CACHE_MAX_ENTRIES, FOOD_CACHE_KEY, TTL, withDeviceCache } from './foodCache.ts';
import { cleanFdcFood, type FdcFood, type FoodLookupClient, type SearchPage } from './foodSearch.ts';

class MemStore {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

const food = cleanFdcFood({ fdcId: 7, description: 'Apple', per100g: { calories: 52 }, perServing: null }) as FdcFood;

function countingClient(found: FdcFood | null = food) {
  const calls = { search: 0, upc: 0 };
  const client: FoodLookupClient = {
    async search(_q, page): Promise<SearchPage> {
      calls.search++;
      return { foods: [food], page, totalPages: 1, totalHits: 1 };
    },
    async lookupUpc() {
      calls.upc++;
      return found;
    },
  };
  return { client, calls };
}

test('the cache key has the shed_ prefix, so Reset app data clears it', () => {
  assert.ok(FOOD_CACHE_KEY.startsWith('shed_'));
});

test('repeat searches come from the device, per query and page, ignoring case and spaces', async () => {
  const store = new MemStore();
  const { client, calls } = countingClient();
  const cached = withDeviceCache(client, store);
  await cached.search('Apple ', 1);
  const again = await cached.search('  apple', 1);
  assert.equal(calls.search, 1);
  assert.equal(again.foods[0].description, 'Apple');
  await cached.search('apple', 2);
  assert.equal(calls.search, 2, 'another page is another request');
});

test('entries expire', async () => {
  const store = new MemStore();
  let now = 1000;
  const { client, calls } = countingClient();
  const cached = withDeviceCache(client, store, FOOD_CACHE_KEY, () => now);
  await cached.search('apple', 1);
  now += TTL.search + 1;
  await cached.search('apple', 1);
  assert.equal(calls.search, 2);
});

test('found barcodes and misses are cached, keyed without leading zeros', async () => {
  const miss = countingClient(null);
  const cached = withDeviceCache(miss.client, new MemStore(), FOOD_CACHE_KEY);
  assert.equal(await cached.lookupUpc('012345678905'), null);
  assert.equal(await cached.lookupUpc('12345678905'), null);
  assert.equal(miss.calls.upc, 1, 'a miss is kept for an hour');

  const hit = countingClient(food);
  const c2 = withDeviceCache(hit.client, new MemStore());
  await c2.lookupUpc('00012345');
  assert.equal((await c2.lookupUpc('12345'.padStart(8, '0')))?.fdcId, 7);
  assert.equal(hit.calls.upc, 1);
});

test('errors are not cached', async () => {
  const store = new MemStore();
  let fail = true;
  let calls = 0;
  const client: FoodLookupClient = {
    async search(_q, page) {
      calls++;
      if (fail) throw new Error('down');
      return { foods: [food], page, totalPages: 1, totalHits: 1 };
    },
    async lookupUpc() {
      return null;
    },
  };
  const cached = withDeviceCache(client, store);
  await assert.rejects(cached.search('apple', 1));
  fail = false;
  await cached.search('apple', 1);
  assert.equal(calls, 2);
});

test('the cache stays within its entry and size limits, keeping the newest', () => {
  const store = new MemStore();
  for (let i = 0; i < CACHE_MAX_ENTRIES + 10; i++) cacheSet(store, 'k', `n${i}`, i, 10_000, i);
  const raw = JSON.parse(store.getItem('k')!);
  assert.equal(Object.keys(raw).length, CACHE_MAX_ENTRIES);
  assert.equal(cacheGet(store, 'k', 'n0', 100), undefined);
  assert.deepEqual(cacheGet(store, 'k', `n${CACHE_MAX_ENTRIES + 9}`, 100), { value: CACHE_MAX_ENTRIES + 9 });

  const big = new MemStore();
  for (let i = 0; i < 20; i++) cacheSet(big, 'k', `b${i}`, 'x'.repeat(40_000), 10_000, i);
  assert.ok(big.getItem('k')!.length <= CACHE_MAX_BYTES);
});

test('a broken or hostile cache value is ignored', () => {
  const store = new MemStore();
  store.setItem('k', '{not json');
  assert.equal(cacheGet(store, 'k', 'a'), undefined);
  store.setItem('k', '{"__proto__":{"e":9e15,"t":1,"v":1},"a":{"e":"soon","v":1}}');
  assert.equal(cacheGet(store, 'k', 'a'), undefined);
  assert.equal(cacheGet(store, 'k', '__proto__'), undefined);
  cacheSet(store, 'k', 'b', 1, 1000, 0);
  assert.deepEqual(cacheGet(store, 'k', 'b', 1), { value: 1 });
});

test('blocked storage does not break lookups', async () => {
  const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  const { client } = countingClient();
  const res = await withDeviceCache(client, blocked).search('apple', 1);
  assert.equal(res.foods.length, 1);
  const res2 = await withDeviceCache(client, undefined).search('apple', 1);
  assert.equal(res2.foods.length, 1);
});

test('the old v1 food cache (real and mock) is deleted once, and the v2 cache is kept', () => {
  const s = new Map<string, string>([
    ['shed_food_cache_v1', '{"u:1":{}}'],
    ['shed_food_cache_v1_mock', '{}'],
    [FOOD_CACHE_KEY, '{}'],
    ['shed_tab_v1', 'x'],
  ]);
  const store = {
    removeItem(k: string) {
      s.delete(k);
    },
  };
  dropLegacyFoodCache(store);
  dropLegacyFoodCache(store); // a second call is harmless
  assert.deepEqual([...s.keys()].sort(), [FOOD_CACHE_KEY, 'shed_tab_v1'].sort());
});

test('blocked storage is ignored when deleting the old cache', () => {
  const store = {
    removeItem() {
      throw new Error('blocked');
    },
  };
  assert.doesNotThrow(() => dropLegacyFoodCache(store));
  assert.doesNotThrow(() => dropLegacyFoodCache(undefined));
});
