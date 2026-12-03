import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { CACHE_MAX_BYTES, CACHE_MAX_ENTRY_BYTES, cacheBytes, cacheGet, cacheSet, trimCaches, type CacheStorage } from './cache.ts';

class FakeStorage implements CacheStorage {
  data = new Map<string, string>();
  /** Throws on setItem once the total would pass this many characters. */
  limit = Infinity;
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
    const others = [...this.data].filter(([key]) => key !== k).reduce((n, [key, val]) => n + key.length + val.length, 0);
    if (others + k.length + v.length > this.limit) throw new Error('QuotaExceededError');
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

const g = globalThis as unknown as { localStorage?: CacheStorage };
afterEach(() => {
  delete g.localStorage;
});
const use = (s: FakeStorage) => {
  g.localStorage = s;
};
const big = (n: number) => 'x'.repeat(n);
const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.now();

test('the localStorage caches together stay under the cap, dropping the oldest saved entries first', () => {
  const s = new FakeStorage();
  use(s);
  for (let i = 0; i < 30; i++) cacheSet('local', i % 2 ? 'couch_tmdb_a_v1' : 'couch_tvmaze_b_v1', `k${i}`, big(100_000), DAY, T0 + i);
  assert.ok(cacheBytes(s) <= CACHE_MAX_BYTES, `${cacheBytes(s)} bytes`);
  assert.ok(cacheBytes(s) > CACHE_MAX_BYTES / 2, 'it still keeps what fits');
  assert.equal(cacheGet('local', 'couch_tvmaze_b_v1', 'k0'), undefined, 'the oldest is gone');
  assert.ok(cacheGet('local', 'couch_tmdb_a_v1', 'k29'), 'the newest is kept');
});

test('one response over the entry cap is not cached, and the existing cache is left alone', () => {
  const s = new FakeStorage();
  use(s);
  cacheSet('local', 'couch_tmdb_a_v1', 'small', [1], DAY);
  cacheSet('local', 'couch_tmdb_a_v1', 'huge', big(CACHE_MAX_ENTRY_BYTES + 10), DAY);
  assert.equal(cacheGet('local', 'couch_tmdb_a_v1', 'huge'), undefined);
  assert.deepEqual(cacheGet('local', 'couch_tmdb_a_v1', 'small'), [1]);
});

test('when a write fails, older cache entries are dropped to make room and the write is retried', () => {
  const s = new FakeStorage();
  use(s);
  for (let i = 0; i < 6; i++) cacheSet('local', 'couch_tmdb_a_v1', `old${i}`, big(10_000), DAY, T0 + i);
  s.limit = 70_000;
  cacheSet('local', 'couch_tvmaze_b_v1', 'new', big(10_000), DAY, T0 + 100);
  assert.ok(cacheGet('local', 'couch_tvmaze_b_v1', 'new'), 'the new entry was saved');
  assert.equal(cacheGet('local', 'couch_tmdb_a_v1', 'old0'), undefined, 'the oldest went first');
  assert.ok(cacheGet('local', 'couch_tmdb_a_v1', 'old5'), 'newer entries stay');
});

test('cacheSet gives up quietly when storage always fails', () => {
  const s = new FakeStorage();
  s.limit = 0;
  use(s);
  assert.doesNotThrow(() => cacheSet('local', 'couch_tmdb_a_v1', 'a', [1], DAY));
  assert.equal(cacheGet('local', 'couch_tmdb_a_v1', 'a'), undefined);
});

test('trimCaches leaves other keys alone and treats entries saved by older versions as oldest', () => {
  const s = new FakeStorage();
  s.data.set('couch_hide_watched_v1', 'true');
  s.data.set('couch_tmdb_a_v1', JSON.stringify({ legacy: { expires: Date.now() + DAY, value: big(500) }, fresh: { expires: Date.now() + DAY, value: big(500), saved: 5 } }));
  trimCaches(s, 700);
  const left = JSON.parse(s.getItem('couch_tmdb_a_v1')!) as Record<string, unknown>;
  assert.deepEqual(Object.keys(left), ['fresh']);
  assert.equal(s.getItem('couch_hide_watched_v1'), 'true');
});
