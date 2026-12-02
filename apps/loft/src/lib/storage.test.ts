import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CACHE_KEY, LIBRARY_KEY } from './books.ts';
import { CACHE_MAX_BYTES, cacheClear, cacheGet, cacheSet, type CacheStore } from './cache.ts';
import { saveWithRetry, type SaveStorage } from './save.ts';

class FakeStorage implements CacheStore, SaveStorage {
  data = new Map<string, string>();
  /** Writes fail while this returns true. */
  failWhen: (key: string, value: string) => boolean = () => false;
  setCalls = 0;
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.setCalls++;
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

test('a failed library save clears the cache and retries once', () => {
  const s = new FakeStorage();
  s.data.set(CACHE_KEY, big(400_000));
  // Quota is only available once the cache is gone.
  s.failWhen = () => s.data.has(CACHE_KEY);
  const ok = saveWithRetry(s, LIBRARY_KEY, [{ key: '/works/OL1W' }], CACHE_KEY);
  assert.equal(ok, true);
  assert.equal(s.data.has(CACHE_KEY), false, 'cache was cleared');
  assert.equal(s.getItem(LIBRARY_KEY), '[{"key":"/works/OL1W"}]');
  assert.equal(s.setCalls, 2, 'one failed try and one retry');
});

test('a save that works first time leaves the cache alone', () => {
  const s = new FakeStorage();
  s.data.set(CACHE_KEY, '{}');
  assert.equal(saveWithRetry(s, LIBRARY_KEY, [], CACHE_KEY), true);
  assert.equal(s.data.has(CACHE_KEY), true);
  assert.equal(s.setCalls, 1);
});

test('a save that still fails after the retry returns false (the app then shows a toast)', () => {
  const s = new FakeStorage();
  s.data.set(CACHE_KEY, '{}');
  s.failWhen = (k) => k !== CACHE_KEY;
  assert.equal(saveWithRetry(s, 'loft_follows_v1', [], CACHE_KEY), false);
  assert.equal(s.setCalls, 2);
  assert.equal(s.data.has(CACHE_KEY), false, 'the cache was still cleared to make room');
});

test('blocked storage and unserializable values return false without throwing', () => {
  assert.equal(saveWithRetry(undefined, 'loft_view_v1', {}, CACHE_KEY), false);
  const broken: SaveStorage = {
    setItem() {
      throw new Error('blocked');
    },
    removeItem() {
      throw new Error('blocked');
    },
  };
  assert.equal(saveWithRetry(broken, 'loft_view_v1', {}, CACHE_KEY), false);
  const circular: Record<string, unknown> = {};
  circular.self = circular;
  assert.equal(saveWithRetry(new FakeStorage(), 'loft_view_v1', circular, CACHE_KEY), false);
});
