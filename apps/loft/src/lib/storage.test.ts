import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CACHE_KEY } from './books.ts';
import { CACHE_MAX_BYTES, cacheClear, cacheGet, cacheSet, type CacheStore } from './cache.ts';

class FakeStorage implements CacheStore {
  data = new Map<string, string>();
  /** Writes fail while this returns true. */
  failWhen: (key: string, value: string) => boolean = () => false;
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (this.failWhen(k, v)) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

const big = (n: number) => 'x'.repeat(n);

test('the cache stays under about 500 KB, evicting the oldest saved entries first', () => {
  const s = new FakeStorage();
  const ttl = 24 * 3600 * 1000;
  for (let i = 0; i < 20; i++) cacheSet(s, CACHE_KEY, `k${i}`, big(60_000), ttl, 1000 + i);
  const raw = s.data.get(CACHE_KEY)!;
  assert.ok(raw.length <= CACHE_MAX_BYTES, `serialized ${raw.length} bytes`);
  assert.ok(raw.length > CACHE_MAX_BYTES / 2, 'it still keeps what fits');
  assert.equal(cacheGet(s, CACHE_KEY, 'k0', 2000), undefined, 'oldest is gone');
  assert.ok(cacheGet(s, CACHE_KEY, 'k19', 2000), 'newest is kept');
  const kept = Object.keys(JSON.parse(raw)).map((k) => Number(k.slice(1)));
  assert.deepEqual(kept.sort((a, b) => a - b), kept.slice().sort((a, b) => a - b));
  assert.equal(Math.min(...kept), 20 - kept.length, 'what is kept is the newest run');
});

test('a single response over the cap is not cached, and the old cache is left alone', () => {
  const s = new FakeStorage();
  cacheSet(s, CACHE_KEY, 'small', [1], 10_000, 0);
  cacheSet(s, CACHE_KEY, 'huge', big(CACHE_MAX_BYTES + 10), 10_000, 1);
  assert.equal(cacheGet(s, CACHE_KEY, 'huge', 2), undefined);
  assert.deepEqual(cacheGet(s, CACHE_KEY, 'small', 2), [1]);
});

test('cacheSet gives up quietly when storage always fails', () => {
  const s = new FakeStorage();
  s.failWhen = () => true;
  assert.doesNotThrow(() => cacheSet(s, CACHE_KEY, 'a', [1], 1000, 0));
  assert.equal(cacheGet(s, CACHE_KEY, 'a', 1), undefined);
});

test('cacheClear removes the cache and tolerates storage without removeItem', () => {
  const s = new FakeStorage();
  cacheSet(s, CACHE_KEY, 'a', [1], 1000, 0);
  cacheClear(s, CACHE_KEY);
  assert.equal(s.getItem(CACHE_KEY), null);
  assert.doesNotThrow(() => cacheClear({ getItem: () => null, setItem: () => undefined }, CACHE_KEY));
  assert.doesNotThrow(() => cacheClear(undefined, CACHE_KEY));
});
