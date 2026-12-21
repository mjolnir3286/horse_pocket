import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getTitleOverview, getTvSeasons } from './tmdb.ts';
import { getTopCast } from './cast.ts';
import { getTvmazeSummary, summaryText } from './tvmaze.ts';
import type { CacheStorage } from '../lib/cache.ts';

class MemStorage implements CacheStorage {
  private m = new Map<string, string>();
  get length() {
    return this.m.size;
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

const g = globalThis as unknown as { localStorage: MemStorage; sessionStorage: MemStorage; fetch: typeof fetch };

function mockFetch(handler: (url: string) => unknown): string[] {
  const urls: string[] = [];
  g.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    urls.push(url);
    return new Response(JSON.stringify(handler(url)), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  return urls;
}

test('synopsis for a show comes from /tv/{id} and fills the seasons and Top cast caches (#404)', async () => {
  g.localStorage = new MemStorage();
  g.sessionStorage = new MemStorage();
  const urls = mockFetch(() => ({ overview: ' A show. ', seasons: [{ season_number: 1, episode_count: 3 }], credits: { cast: [{ name: 'Lead' }] } }));
  assert.equal(await getTitleOverview('tv', 601), 'A show.');
  assert.equal(urls.length, 1);
  assert.match(urls[0], /\/tv\/601\?/);
  await new Promise((r) => setTimeout(r, 0));
  assert.equal((await getTvSeasons(601))[0].episodeCount, 3);
  assert.deepEqual((await getTopCast({ mediaType: 'tv', id: 601, tmdbless: false, tvmazeId: null })).map((c) => c.name), ['Lead']);
  assert.equal(await getTitleOverview('tv', 601), 'A show.');
  assert.equal(urls.length, 1);
});

test('synopsis for a movie comes from /movie/{id}, and an empty overview is cached as empty (#404)', async () => {
  g.localStorage = new MemStorage();
  g.sessionStorage = new MemStorage();
  const urls = mockFetch(() => ({}));
  assert.equal(await getTitleOverview('movie', 602), '');
  assert.equal(await getTitleOverview('movie', 602), '');
  assert.equal(urls.length, 1);
  assert.match(urls[0], /\/movie\/602\?/);
});

test('TVmaze summaries lose their HTML and are cached (#404)', async () => {
  assert.equal(summaryText('<p>Hello <b>there</b> &amp; you.</p>'), 'Hello there & you.');
  assert.equal(summaryText(null), '');
  assert.equal(summaryText('<p>Fish &amp;lt; chips &quot;quoted&quot; &#39;apos&#39; &nbsp;end</p>'), 'Fish &lt; chips "quoted" \'apos\' end');
  assert.equal(summaryText('<scr<script>ipt>alert(1)</scr<script>ipt>Safe <b>text</b>'), 'ipt>alert(1)ipt>Safe text');
  assert.equal(summaryText('<p>Line one\n  line two</p>'), 'Line one line two');
  g.localStorage = new MemStorage();
  g.sessionStorage = new MemStorage();
  const urls = mockFetch(() => ({ summary: '<p>A TVmaze show.</p>' }));
  assert.equal(await getTvmazeSummary(77), 'A TVmaze show.');
  assert.equal(await getTvmazeSummary(77), 'A TVmaze show.');
  assert.equal(urls.length, 1);
});
