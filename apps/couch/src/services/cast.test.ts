import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { tmdbCast, tvmazeCast, getTopCast } from './cast.ts';
import { getTvSeasons } from './tmdb.ts';
import { cacheGet, type CacheStorage } from '../lib/cache.ts';

test('TMDB credits become cast in billing order, with w185 photos and null when missing', () => {
  const list = tmdbCast({
    credits: {
      cast: [
        { name: 'Second', character: 'B', profile_path: '/b.jpg', order: 1 },
        { name: 'First', character: 'A', profile_path: '/a.jpg', order: 0 },
        { name: 'No photo', character: '', profile_path: null, order: 2 },
      ],
    },
  });
  assert.deepEqual(list.map((c) => c.name), ['First', 'Second', 'No photo']);
  assert.equal(list[0].photo, 'https://image.tmdb.org/t/p/w185/a.jpg');
  assert.equal(list[2].photo, null);
  assert.deepEqual(tmdbCast({}), []);
});

test('TVmaze cast keeps list order and uses the medium portrait', () => {
  const list = tvmazeCast([
    { person: { name: 'Mike Vogel', image: { medium: 'https://static.tvmaze.com/uploads/images/medium_portrait/0/1815.jpg' } }, character: { name: 'Dale' } },
    { person: { name: 'Someone', image: null }, character: {} },
  ]);
  assert.deepEqual(list, [
    { name: 'Mike Vogel', character: 'Dale', photo: 'https://static.tvmaze.com/uploads/images/medium_portrait/0/1815.jpg' },
    { name: 'Someone', character: '', photo: null },
  ]);
  assert.deepEqual(tvmazeCast(null), []);
});

class MemStorage implements CacheStorage {
  data = new Map<string, string>();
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

const g = globalThis as unknown as { localStorage?: CacheStorage; fetch: typeof fetch };
const realFetch = g.fetch;
afterEach(() => {
  delete g.localStorage;
  g.fetch = realFetch;
});

function mockFetch(handler: (url: string) => unknown): string[] {
  const urls: string[] = [];
  g.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    urls.push(url);
    return new Response(JSON.stringify(handler(url)), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  return urls;
}

const tvDetails = {
  seasons: [{ season_number: 1, name: 'Season 1', episode_count: 8 }],
  credits: { cast: [{ name: 'Lead', character: 'Hero', profile_path: '/l.jpg', order: 0 }] },
};

test('opening a show: seasons and Top cast share one /tv/{id} request with credits appended, and both are cached on the device', async () => {
  g.localStorage = new MemStorage();
  const urls = mockFetch(() => tvDetails);
  const [seasons, cast] = await Promise.all([
    getTvSeasons(501),
    getTopCast({ mediaType: 'tv', id: 501, tmdbless: false, tvmazeId: null }),
  ]);
  assert.equal(urls.length, 1);
  assert.match(urls[0], /\/tv\/501\?/);
  assert.match(urls[0], /append_to_response=credits/);
  assert.equal(seasons[0].episodeCount, 8);
  assert.deepEqual(cast.map((c) => c.name), ['Lead']);
  await new Promise((r) => setTimeout(r, 0));
  // Later opens read the on-device caches, with no new request.
  await getTvSeasons(501);
  assert.deepEqual((await getTopCast({ mediaType: 'tv', id: 501, tmdbless: false, tvmazeId: null })).map((c) => c.name), ['Lead']);
  assert.equal(urls.length, 1);
  assert.ok(cacheGet('local', 'couch_cast_v1', 'tv-501'));
});

test('the seasons call alone fills the Top cast cache', async () => {
  g.localStorage = new MemStorage();
  const urls = mockFetch(() => tvDetails);
  await getTvSeasons(502);
  await new Promise((r) => setTimeout(r, 0));
  const cast = await getTopCast({ mediaType: 'tv', id: 502, tmdbless: false, tvmazeId: null });
  assert.deepEqual(cast.map((c) => c.name), ['Lead']);
  assert.equal(urls.length, 1);
});

test('movies use one /movie/{id} request with credits, then the on-device cache', async () => {
  g.localStorage = new MemStorage();
  const urls = mockFetch(() => ({ credits: { cast: [{ name: 'Star', character: 'X', order: 0 }] } }));
  await getTopCast({ mediaType: 'movie', id: 601, tmdbless: false, tvmazeId: null });
  await getTopCast({ mediaType: 'movie', id: 601, tmdbless: false, tvmazeId: null });
  assert.equal(urls.length, 1);
  assert.match(urls[0], /\/movie\/601\?.*append_to_response=credits/);
});

test('TVmaze-only shows cache /shows/{id}/cast on the device', async () => {
  g.localStorage = new MemStorage();
  const urls = mockFetch(() => [{ person: { name: 'TV Actor', image: null }, character: { name: 'Y' } }]);
  const a = await getTopCast({ mediaType: 'tv', id: 701, tmdbless: true, tvmazeId: 77 });
  const b = await getTopCast({ mediaType: 'tv', id: 701, tmdbless: true, tvmazeId: 77 });
  assert.equal(urls.length, 1);
  assert.match(urls[0], /relay\.horsepocket\.com\/tvmaze\/shows\/77\/cast/);
  assert.deepEqual(a, b);
  assert.equal(a[0].name, 'TV Actor');
});
