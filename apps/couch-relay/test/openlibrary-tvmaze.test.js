import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import worker from '../src/worker.js';

const ORIGIN = 'https://horsepocket.com';
const BASE = 'https://relay.horsepocket.com';
const FIELDS = 'key,title,author_name,author_key,first_publish_year,cover_i,cover_edition_key,isbn,ebook_access,format,subject,series_name,last_modified_i';
const F = `&fields=${encodeURIComponent(FIELDS)}`;

const realFetch = globalThis.fetch;
const realCaches = globalThis.caches;
let upstream;
let respond;

function fakeCache() {
  const store = new Map();
  return {
    store,
    async match(request) {
      const hit = store.get(request.url);
      return hit ? hit.clone() : undefined;
    },
    async put(request, response) {
      store.set(request.url, response.clone());
    },
  };
}
const json = (obj, status = 200, type = 'application/json') =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': type } });

async function run(path, { origin = ORIGIN, method = 'GET' } = {}) {
  const pending = [];
  const headers = { 'CF-Connecting-IP': '203.0.113.7' };
  if (origin) headers.Origin = origin;
  const res = await worker.fetch(new Request(`${BASE}${path}`, { method, headers }), {}, {
    waitUntil: (p) => pending.push(p),
  });
  await Promise.all(pending);
  return res;
}

beforeEach(() => {
  upstream = [];
  globalThis.caches = { default: fakeCache() };
  respond = () => json({ docs: [] });
  globalThis.fetch = async (url, init = {}) => {
    upstream.push({ url: String(url), headers: init.headers });
    return respond(String(url));
  };
});
afterEach(() => {
  globalThis.fetch = realFetch;
  globalThis.caches = realCaches;
});

describe('Open Library routes (#259)', () => {
  const allowed = [
    [`/openlibrary/search.json?q=dune&limit=30${F}`, 'https://openlibrary.org/search.json?'],
    [`/openlibrary/search.json?title=dune&limit=30${F}`, 'https://openlibrary.org/search.json?'],
    [`/openlibrary/search.json?author=herbert&limit=30${F}`, 'https://openlibrary.org/search.json?'],
    [`/openlibrary/search.json?subject=Science+Fiction&limit=12${F}`, 'https://openlibrary.org/search.json?'],
    [`/openlibrary/search.json?isbn=9780441013593&limit=1${F}`, 'https://openlibrary.org/search.json?'],
    [`/openlibrary/search.json?q=${encodeURIComponent('first_publish_year:[2025 TO 2027]')}&sort=new&limit=40${F}`, 'https://openlibrary.org/search.json?'],
    [
      `/openlibrary/search.json?q=${encodeURIComponent(`author_key:(${Array.from({ length: 40 }, (_, i) => `OL${100000000000 + i}A`).join(' OR ')}) AND first_publish_year:[* TO 2027]`)}&sort=new&limit=100${F}`,
      'https://openlibrary.org/search.json?',
    ],
    ['/openlibrary/search/authors.json?q=herbert&limit=8&fields=key%2Cname%2Ctop_work%2Cwork_count%2Cbirth_date', 'https://openlibrary.org/search/authors.json?'],
    ['/openlibrary/trending/weekly.json?limit=24', 'https://openlibrary.org/trending/weekly.json?'],
    ['/openlibrary/works/OL893414W.json', 'https://openlibrary.org/works/OL893414W.json'],
  ];

  it('forwards every lookup Loft makes, with the Horse Pocket User-Agent and no key', async () => {
    for (const [path, want] of allowed) {
      const res = await run(path);
      assert.equal(res.status, 200, path);
      assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);
      assert.ok(upstream.at(-1).url.startsWith(want), upstream.at(-1).url);
      assert.match(upstream.at(-1).headers['User-Agent'], /^HorsePocket\//);
      assert.equal(upstream.at(-1).headers.Authorization, undefined);
    }
    assert.equal(upstream.length, allowed.length);
  });

  it('passes the upstream JSON through unchanged', async () => {
    respond = () => json({ docs: [{ key: '/works/OL1W', title: 'Dune' }] });
    const res = await run(`/openlibrary/search.json?q=dune${F}`);
    assert.deepEqual(await res.json(), { docs: [{ key: '/works/OL1W', title: 'Dune' }] });
  });

  it('caches a result at the edge, and drops unknown parameters', async () => {
    const a = await run(`/openlibrary/search.json?q=dune${F}&callback=evil`);
    assert.equal(a.headers.get('X-Relay-Cache'), 'MISS');
    assert.equal(a.headers.get('Cache-Control'), 'public, max-age=3600');
    const b = await run(`/openlibrary/search.json?q=dune${F}`);
    assert.equal(b.headers.get('X-Relay-Cache'), 'HIT');
    assert.equal(upstream.length, 1);
    assert.ok(!upstream[0].url.includes('callback'));
  });

  it('refuses paths and inputs outside the allowlist without calling Open Library', async () => {
    const bad = [
      ['/openlibrary/books/OL1M.json', 404],
      ['/openlibrary/search/inside.json?q=x', 404],
      ['/openlibrary/authors/OL1A.json', 404],
      ['/openlibrary/works/OL1W/editions.json', 404],
      ['/openlibrary/trending/daily.json', 404],
      ['/openlibrary/search.json', 400],
      ['/openlibrary/search.json?q=', 400],
      ['/openlibrary/search.json?q=dune&limit=500', 400],
      ['/openlibrary/search.json?q=dune&sort=rating', 400],
      ['/openlibrary/search.json?isbn=12345', 400],
      [`/openlibrary/search.json?q=${'a'.repeat(1001)}`, 400],
      ['/openlibrary/search.json?q=a&q=b', 400],
      ['/openlibrary/search/authors.json?limit=5', 400],
    ];
    for (const [path, status] of bad) {
      const res = await run(path);
      assert.equal(res.status, status, path);
    }
    assert.equal(upstream.length, 0);
  });

  it('keeps the Origin check, GET only, and generic upstream errors', async () => {
    assert.equal((await run('/openlibrary/trending/weekly.json', { origin: 'https://evil.example' })).status, 403);
    assert.equal((await run('/openlibrary/trending/weekly.json', { origin: null })).status, 403);
    assert.equal((await run('/openlibrary/trending/weekly.json', { method: 'POST' })).status, 405);
    respond = () => json({ error: 'secret detail' }, 404);
    const nf = await run('/openlibrary/works/OL1W.json');
    assert.equal(nf.status, 404);
    assert.deepEqual(await nf.json(), { error: 'Not found' });
    respond = () => json({}, 500);
    assert.equal((await run('/openlibrary/works/OL2W.json')).status, 502);
    respond = () => json({}, 429);
    assert.equal((await run('/openlibrary/works/OL3W.json')).status, 429);
    respond = () => new Response('<html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
    assert.equal((await run('/openlibrary/works/OL4W.json')).status, 502);
    // Errors are not cached.
    respond = () => json({ key: '/works/OL1W' });
    assert.equal((await run('/openlibrary/works/OL1W.json')).headers.get('X-Relay-Cache'), 'MISS');
  });
});

describe('TVmaze routes (#259)', () => {
  const allowed = [
    ['/tvmaze/lookup/shows?imdb=tt0903747', 'https://api.tvmaze.com/lookup/shows?imdb=tt0903747', 86400],
    ['/tvmaze/lookup/shows?thetvdb=81189', 'https://api.tvmaze.com/lookup/shows?thetvdb=81189', 86400],
    [
      '/tvmaze/shows/169?embed[]=nextepisode&embed[]=previousepisode',
      'https://api.tvmaze.com/shows/169?embed%5B%5D=nextepisode&embed%5B%5D=previousepisode',
      21600,
    ],
    ['/tvmaze/shows/169', 'https://api.tvmaze.com/shows/169', 21600],
    ['/tvmaze/shows/169/episodes', 'https://api.tvmaze.com/shows/169/episodes', 21600],
    ['/tvmaze/shows/169/cast', 'https://api.tvmaze.com/shows/169/cast', 86400],
  ];

  it('forwards every lookup Couch makes', async () => {
    for (const [path, want, ttl] of allowed) {
      const res = await run(path);
      assert.equal(res.status, 200, path);
      assert.equal(upstream.at(-1).url, want);
      assert.equal(res.headers.get('Cache-Control'), `public, max-age=${ttl}`);
      assert.match(upstream.at(-1).headers['User-Agent'], /^HorsePocket\//);
    }
  });

  it('caches at the edge', async () => {
    await run('/tvmaze/shows/169/cast');
    const b = await run('/tvmaze/shows/169/cast');
    assert.equal(b.headers.get('X-Relay-Cache'), 'HIT');
    assert.equal(upstream.length, 1);
  });

  it('refuses paths and inputs outside the allowlist without calling TVmaze', async () => {
    const bad = [
      ['/tvmaze/search/shows?q=x', 404],
      ['/tvmaze/shows/169/seasons', 404],
      ['/tvmaze/people/1', 404],
      ['/tvmaze/schedule', 404],
      ['/tvmaze/shows/abc', 404],
      ['/tvmaze/lookup/shows', 400],
      ['/tvmaze/lookup/shows?imdb=tt1&thetvdb=2', 400],
      ['/tvmaze/lookup/shows?imdb=0903747', 400],
      ['/tvmaze/lookup/shows?thetvdb=abc', 400],
      ['/tvmaze/shows/169?embed[]=cast', 400],
      ['/tvmaze/shows/169/episodes?embed[]=nextepisode', 200],
    ];
    for (const [path, status] of bad) {
      const res = await run(path);
      assert.equal(res.status, status, path);
    }
    // The last one drops the unknown embed and is allowed.
    assert.equal(upstream.length, 1);
    assert.equal(upstream[0].url, 'https://api.tvmaze.com/shows/169/episodes');
  });

  it('answers a TVmaze lookup miss as 404, so Couch tries the next id', async () => {
    respond = () => json({ name: 'Not Found' }, 404);
    const res = await run('/tvmaze/lookup/shows?imdb=tt0000001');
    assert.equal(res.status, 404);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  });

  it('keeps the Origin check and shares the rate limit', async () => {
    assert.equal((await run('/tvmaze/shows/169', { origin: 'https://evil.example' })).status, 403);
    let calls = 0;
    const pending = [];
    const res = await worker.fetch(
      new Request(`${BASE}/tvmaze/shows/169`, { headers: { Origin: ORIGIN, 'CF-Connecting-IP': '203.0.113.9' } }),
      { RATE_BURST: { limit: async () => (calls++, { success: false }) } },
      { waitUntil: (p) => pending.push(p) },
    );
    assert.equal(res.status, 429);
    assert.equal(calls, 1);
  });
});
