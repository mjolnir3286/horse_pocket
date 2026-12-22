import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import * as workerModule from '../src/worker.js';
import worker, { checkRateLimit, clientKey } from '../src/worker.js';

const ORIGIN = 'https://mjolnir3286.github.io';
const BASE = 'https://couch-relay.example.workers.dev';

/** A limiter like the Workers binding: allows `limit` calls per key, then refuses. */
function fakeLimiter(limit) {
  const counts = new Map();
  const calls = [];
  return {
    calls,
    async limit({ key, delta = 1 }) {
      calls.push({ key, delta });
      const used = (counts.get(key) ?? 0) + delta;
      counts.set(key, used);
      return { success: used <= limit };
    },
  };
}

function req(path = '/tmdb/configuration', { origin = ORIGIN, ip = '203.0.113.7', method = 'GET' } = {}) {
  const headers = {};
  if (origin) headers.Origin = origin;
  if (ip) headers['CF-Connecting-IP'] = ip;
  return new Request(`${BASE}${path}`, { method, headers });
}

const ctx = { waitUntil() {} };
let upstreamCalls;
const realFetch = globalThis.fetch;
const realCaches = globalThis.caches;
const realWarn = console.warn;
const realError = console.error;
let warnings;
let errors;

beforeEach(() => {
  upstreamCalls = 0;
  warnings = [];
  errors = [];
  console.warn = (...args) => warnings.push(args);
  console.error = (...args) => errors.push(args);
  // No cache, and a fake TMDB.
  globalThis.caches = { default: { match: async () => undefined, put: async () => undefined } };
  globalThis.fetch = async () => {
    upstreamCalls += 1;
    return new Response('{"ok":true}', { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
});

afterEach(() => {
  console.warn = realWarn;
  console.error = realError;
  globalThis.fetch = realFetch;
  globalThis.caches = realCaches;
});

describe('clientKey', () => {
  it('uses the connecting IPv4 address', () => {
    assert.equal(clientKey(req('/x', { ip: '203.0.113.7' })), 'ip:203.0.113.7');
  });
  it('groups IPv6 by its /64', () => {
    const a = clientKey(req('/x', { ip: '2001:db8:1:2:aaaa:bbbb:cccc:dddd' }));
    const b = clientKey(req('/x', { ip: '2001:0db8:0001:0002::1' }));
    assert.equal(a, 'ip:2001:db8:1:2');
    assert.equal(b, a);
    assert.notEqual(clientKey(req('/x', { ip: '2001:db8:1:3::1' })), a);
  });
  it('expands :: correctly', () => {
    assert.equal(clientKey(req('/x', { ip: '::1' })), 'ip:0:0:0:0');
    assert.equal(clientKey(req('/x', { ip: 'fe80::1:2' })), 'ip:fe80:0:0:0');
  });
  it('falls back to one shared bucket with no IP header', () => {
    assert.equal(clientKey(req('/x', { ip: null })), 'ip:unknown');
  });
});

describe('checkRateLimit', () => {
  it('passes when no binding exists (older deploy, tests, local dev)', async () => {
    assert.equal(await checkRateLimit(req(), {}), null);
    assert.equal(await checkRateLimit(req(), undefined), null);
  });
  it('names the limit that was hit', async () => {
    const env = { RATE_BURST: fakeLimiter(1), RATE_SUSTAINED: fakeLimiter(100) };
    assert.equal(await checkRateLimit(req(), env), null);
    assert.equal(await checkRateLimit(req(), env), 'RATE_BURST');
  });
  it('checks the sustained limit too', async () => {
    const env = { RATE_BURST: fakeLimiter(100), RATE_SUSTAINED: fakeLimiter(1) };
    assert.equal(await checkRateLimit(req(), env), null);
    assert.equal(await checkRateLimit(req(), env), 'RATE_SUSTAINED');
  });
  it('passes the weight through, so a costlier route can use more of the allowance', async () => {
    const env = { RATE_BURST: fakeLimiter(10), RATE_SUSTAINED: fakeLimiter(100) };
    assert.equal(await checkRateLimit(req(), env, 6), null);
    assert.equal(await checkRateLimit(req(), env, 6), 'RATE_BURST');
    assert.equal(env.RATE_BURST.calls[0].delta, 6);
  });
  it('fails open if the limiter throws', async () => {
    const broken = { limit: async () => { throw new Error('boom'); } };
    assert.equal(await checkRateLimit(req(), { RATE_BURST: broken, RATE_SUSTAINED: broken }), null);
  });
  it('logs a limiter error with the binding name and message, and nothing identifying', async () => {
    const broken = { limit: async () => { throw new Error('boom'); } };
    const env = { TMDB_TOKEN: 'secret-test-token', RATE_BURST: broken };
    await checkRateLimit(req('/x', { ip: '203.0.113.7' }), env);
    assert.equal(errors.length, 1);
    assert.deepEqual(errors[0][0], { event: 'rate_limit_error', binding: 'RATE_BURST', message: 'boom' });
    const logged = JSON.stringify(errors);
    assert.ok(!logged.includes('203.0.113.7'));
    assert.ok(!logged.includes('secret-test-token'));
  });
  it('shortens a very long limiter error message', async () => {
    const broken = { limit: async () => { throw new Error('x'.repeat(5000)); } };
    await checkRateLimit(req(), { RATE_BURST: broken });
    assert.equal(errors[0][0].message.length, 200);
  });
  it('does not log when the limiter works', async () => {
    await checkRateLimit(req(), { RATE_BURST: fakeLimiter(5), RATE_SUSTAINED: fakeLimiter(5) });
    assert.equal(errors.length, 0);
    assert.equal(warnings.length, 0);
  });
});

describe('worker with the rate limit', () => {
  it('works exactly as before when no limiter is bound', async () => {
    const res = await worker.fetch(req(), { TMDB_TOKEN: 't' }, ctx);
    assert.equal(res.status, 200);
    assert.equal(upstreamCalls, 1);
  });

  it('serves requests under the limit', async () => {
    const env = { TMDB_TOKEN: 't', RATE_BURST: fakeLimiter(3), RATE_SUSTAINED: fakeLimiter(10) };
    for (let i = 0; i < 3; i += 1) {
      const res = await worker.fetch(req(), env, ctx);
      assert.equal(res.status, 200);
    }
  });

  it('returns a short 429 with CORS and Retry-After once a client goes over, without calling TMDB', async () => {
    const env = { TMDB_TOKEN: 't', RATE_BURST: fakeLimiter(2), RATE_SUSTAINED: fakeLimiter(10) };
    await worker.fetch(req(), env, ctx);
    await worker.fetch(req(), env, ctx);
    upstreamCalls = 0;
    const res = await worker.fetch(req(), env, ctx);
    assert.equal(res.status, 429);
    assert.deepEqual(await res.json(), { error: 'Too many requests, try again shortly' });
    assert.equal(res.headers.get('Retry-After'), '10');
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);
    assert.equal(res.headers.get('Cache-Control'), 'no-store');
    assert.equal(upstreamCalls, 0);
  });

  it('warns when it blocks a request, with the limit name and location but no IP or token', async () => {
    const env = { TMDB_TOKEN: 'secret-test-token', RATE_BURST: fakeLimiter(0), RATE_SUSTAINED: fakeLimiter(10) };
    const request = req('/tmdb/configuration', { ip: '203.0.113.7' });
    Object.defineProperty(request, 'cf', { value: { colo: 'IAD' } });
    await worker.fetch(request, env, ctx);
    assert.equal(warnings.length, 1);
    assert.deepEqual(warnings[0][0], { event: 'rate_limited', limit: 'RATE_BURST', colo: 'IAD', method: 'GET' });
    const logged = JSON.stringify(warnings);
    assert.ok(!logged.includes('203.0.113.7'));
    assert.ok(!logged.includes('secret-test-token'));
  });

  it('does not warn for requests that are allowed', async () => {
    const env = { TMDB_TOKEN: 't', RATE_BURST: fakeLimiter(5), RATE_SUSTAINED: fakeLimiter(5) };
    await worker.fetch(req(), env, ctx);
    assert.equal(warnings.length, 0);
  });

  it('uses a longer Retry-After for the sustained limit', async () => {
    const env = { TMDB_TOKEN: 't', RATE_BURST: fakeLimiter(100), RATE_SUSTAINED: fakeLimiter(1) };
    await worker.fetch(req(), env, ctx);
    const res = await worker.fetch(req(), env, ctx);
    assert.equal(res.status, 429);
    assert.equal(res.headers.get('Retry-After'), '60');
  });

  it('limits each client separately', async () => {
    const env = { TMDB_TOKEN: 't', RATE_BURST: fakeLimiter(1), RATE_SUSTAINED: fakeLimiter(10) };
    assert.equal((await worker.fetch(req('/tmdb/configuration', { ip: '198.51.100.1' }), env, ctx)).status, 200);
    assert.equal((await worker.fetch(req('/tmdb/configuration', { ip: '198.51.100.1' }), env, ctx)).status, 429);
    assert.equal((await worker.fetch(req('/tmdb/configuration', { ip: '198.51.100.2' }), env, ctx)).status, 200);
  });

  it('limits every path, including ones that would 404, so probing is limited too', async () => {
    const env = { TMDB_TOKEN: 't', RATE_BURST: fakeLimiter(1), RATE_SUSTAINED: fakeLimiter(10) };
    assert.equal((await worker.fetch(req('/fdc/v1/foods/search'), env, ctx)).status, 404);
    assert.equal((await worker.fetch(req('/fdc/v1/foods/search'), env, ctx)).status, 429);
  });

  it('does not spend allowance on a refused origin', async () => {
    const limiter = fakeLimiter(100);
    const env = { TMDB_TOKEN: 't', RATE_BURST: limiter, RATE_SUSTAINED: fakeLimiter(100) };
    const res = await worker.fetch(req('/tmdb/configuration', { origin: 'https://evil.example' }), env, ctx);
    assert.equal(res.status, 403);
    assert.equal(limiter.calls.length, 0);
  });

  it('keeps the existing errors: wrong method is 405 and unknown tmdb path is 404', async () => {
    const env = { TMDB_TOKEN: 't', RATE_BURST: fakeLimiter(100), RATE_SUSTAINED: fakeLimiter(100) };
    assert.equal((await worker.fetch(req('/tmdb/configuration', { method: 'POST' }), env, ctx)).status, 405);
    assert.equal((await worker.fetch(req('/tmdb/nope'), env, ctx)).status, 404);
  });

  it('never exposes the token', async () => {
    const env = { TMDB_TOKEN: 'secret-test-token', RATE_BURST: fakeLimiter(0), RATE_SUSTAINED: fakeLimiter(0) };
    const res = await worker.fetch(req(), env, ctx);
    assert.equal(res.status, 429);
    assert.ok(!(await res.text()).includes('secret-test-token'));
  });
});

describe('allowed production origins', () => {
  const env = { TMDB_TOKEN: 't' };

  for (const origin of [
    'https://mjolnir3286.github.io',
    'https://horsepocket.com',
    'https://www.horsepocket.com',
    'https://couch.horsepocket.com',
    'https://shed.horsepocket.com',
    'https://loft.horsepocket.com',
  ]) {
    it(`allows ${origin} on OPTIONS and echoes Access-Control-Allow-Origin`, async () => {
      const res = await worker.fetch(req('/tmdb/configuration', { origin, method: 'OPTIONS' }), env, ctx);
      assert.equal(res.status, 204);
      assert.equal(res.headers.get('Access-Control-Allow-Origin'), origin);
    });

    it(`allows ${origin} on GET and echoes Access-Control-Allow-Origin`, async () => {
      const res = await worker.fetch(req('/tmdb/configuration', { origin }), env, ctx);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('Access-Control-Allow-Origin'), origin);
    });
  }

  for (const origin of [
    'https://horsepocket.com.evil.com',
    'http://horsepocket.com',
    'https://evilhorsepocket.com',
    'https://turn.horsepocket.com',
    'http://couch.horsepocket.com',
    'https://couch.horsepocket.com.evil.com',
  ]) {
    it(`refuses ${origin} with 403`, async () => {
      const res = await worker.fetch(req('/tmdb/configuration', { origin, method: 'OPTIONS' }), env, ctx);
      assert.equal(res.status, 403);
      assert.equal(res.headers.get('Access-Control-Allow-Origin'), null);
    });
  }

  it('still allows localhost only when ALLOW_LOCAL_ORIGINS is true', async () => {
    const local = 'http://localhost:4173';
    const off = await worker.fetch(req('/tmdb/configuration', { origin: local, method: 'OPTIONS' }), env, ctx);
    assert.equal(off.status, 403);
    const on = await worker.fetch(
      req('/tmdb/configuration', { origin: local, method: 'OPTIONS' }),
      { ...env, ALLOW_LOCAL_ORIGINS: 'true' },
      ctx,
    );
    assert.equal(on.status, 204);
    assert.equal(on.headers.get('Access-Control-Allow-Origin'), local);
  });
});

/** A working in-memory Cache API: stores what is put, keyed by URL, and records every key used. */
function fakeCache() {
  const store = new Map();
  const puts = [];
  const matches = [];
  return {
    store,
    puts,
    matches,
    async match(request) {
      matches.push(request.url);
      const hit = store.get(request.url);
      return hit ? hit.clone() : undefined;
    },
    async put(request, response) {
      puts.push({ url: request.url, cacheControl: response.headers.get('Cache-Control'), status: response.status });
      store.set(request.url, response.clone());
    },
  };
}

const DISCOVER =
  '/tmdb/discover/tv?watch_region=US&with_watch_providers=8&with_watch_monetization_types=flatrate%7Cfree%7Cads&sort_by=popularity.desc&include_adult=false&language=en-US&page=1';
const TRENDING = '/tmdb/trending/all/week?language=en-US';

/** Runs a request and lets background work (cache.put) finish, like the Workers runtime does. */
async function run(path, env, opts) {
  const pending = [];
  const res = await worker.fetch(req(path, opts), env, { waitUntil: (p) => pending.push(p) });
  await Promise.all(pending);
  return res;
}

describe('edge cache', () => {
  it('only exports functions, because a Worker module cannot export plain values', () => {
    for (const [name, value] of Object.entries(workerModule)) {
      assert.ok(name === 'default' || typeof value === 'function', `${name} is not a function`);
    }
  });

  let cache;
  beforeEach(() => {
    cache = fakeCache();
    globalThis.caches = { default: cache };
  });

  for (const [name, path] of [['discover', DISCOVER], ['trending', TRENDING]]) {
    it(`caches ${name}: the first request is a MISS, the next is a HIT that does not reach TMDB`, async () => {
      const env = { TMDB_TOKEN: 't' };
      const first = await run(path, env);
      assert.equal(first.status, 200);
      assert.equal(first.headers.get('X-Relay-Cache'), 'MISS');
      assert.equal(first.headers.get('Cache-Control'), 'public, max-age=14400');
      assert.equal(upstreamCalls, 1);
      assert.equal(cache.puts.length, 1);
      assert.equal(cache.puts[0].cacheControl, 'public, max-age=14400');

      const second = await run(path, env);
      assert.equal(second.status, 200);
      assert.equal(second.headers.get('X-Relay-Cache'), 'HIT');
      assert.equal(await second.text(), '{"ok":true}');
      assert.equal(upstreamCalls, 1);
      assert.equal(cache.puts.length, 1);
    });
  }

  it('gives different queries different cache entries, and the same query in any order one entry', async () => {
    const env = { TMDB_TOKEN: 't' };
    await run('/tmdb/trending/all/week?language=en-US&page=1', env);
    await run('/tmdb/trending/all/week?page=1&language=en-US', env);
    assert.equal(upstreamCalls, 1);
    await run('/tmdb/trending/all/week?language=en-US&page=2', env);
    assert.equal(upstreamCalls, 2);
    await run('/tmdb/trending/movie/week?language=en-US&page=1', env);
    assert.equal(upstreamCalls, 3);
    assert.equal(cache.store.size, 3);
  });

  it('builds the key from the path and sanitized query only: no token, no origin, no unknown params', async () => {
    const env = { TMDB_TOKEN: 'secret-test-token' };
    await run(`${TRENDING}&api_key=abc&junk=1`, env);
    await run(TRENDING, env, { origin: ORIGIN });
    assert.equal(upstreamCalls, 1);
    const [key] = cache.puts.map((p) => p.url);
    assert.equal(key, 'https://couch-relay.cache/tmdb/trending/all/week?language=en-US');
    assert.ok(!key.includes('secret-test-token'));
  });

  it('serves a cached answer without the Origin check being skipped: a refused origin still gets 403', async () => {
    const env = { TMDB_TOKEN: 't' };
    await run(TRENDING, env);
    const res = await run(TRENDING, env, { origin: 'https://evil.example' });
    assert.equal(res.status, 403);
  });

  it('adds CORS and exposes X-Relay-Cache on a HIT', async () => {
    const env = { TMDB_TOKEN: 't' };
    await run(TRENDING, env);
    const res = await run(TRENDING, env);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);
    assert.equal(res.headers.get('Access-Control-Expose-Headers'), 'X-Relay-Cache');
  });

  it('caches every other allowed route, with a 1-hour TTL for search and 24 hours for the rest', async () => {
    const env = { TMDB_TOKEN: 't' };
    const cases = [
      ['/tmdb/search/multi?query=dune', 3600],
      ['/tmdb/search/movie?query=dune', 3600],
      ['/tmdb/search/tv?query=dune', 3600],
      ['/tmdb/movie/438631', 86400],
      ['/tmdb/tv/1399?append_to_response=watch/providers', 86400],
      ['/tmdb/movie/438631/watch/providers', 86400],
      ['/tmdb/tv/1399/watch/providers', 86400],
      ['/tmdb/tv/1399/season/1/watch/providers', 86400],
      ['/tmdb/tv/1399/external_ids', 86400],
      ['/tmdb/movie/438631/recommendations', 86400],
      ['/tmdb/tv/1399/recommendations', 86400],
      ['/tmdb/configuration', 86400],
    ];
    for (const [path, ttl] of cases) {
      cache.puts.length = 0;
      const before = upstreamCalls;
      const first = await run(path, env);
      const second = await run(path, env);
      assert.equal(first.status, 200, path);
      assert.equal(first.headers.get('X-Relay-Cache'), 'MISS', path);
      assert.equal(first.headers.get('Cache-Control'), `public, max-age=${ttl}`, path);
      assert.equal(second.headers.get('X-Relay-Cache'), 'HIT', path);
      assert.equal(await second.text(), '{"ok":true}', path);
      assert.equal(upstreamCalls, before + 1, path);
      assert.equal(cache.puts.length, 1, path);
      assert.equal(cache.puts[0].cacheControl, `public, max-age=${ttl}`, path);
    }
  });

  it('does not cache any error from TMDB', async () => {
    const env = { TMDB_TOKEN: 't' };
    for (const status of [404, 429, 500, 503]) {
      cache.puts.length = 0;
      globalThis.fetch = async () => new Response('{"status_message":"secret detail"}', { status, headers: { 'Content-Type': 'application/json' } });
      const res = await run(DISCOVER, env);
      assert.equal(res.status, status === 404 ? 404 : status === 429 ? 429 : 502);
      assert.ok(!(await res.text()).includes('secret detail'));
      assert.equal(cache.puts.length, 0);
    }
    assert.equal(cache.store.size, 0);
  });

  it('does not cache a 200 that is not JSON, and a failed fetch', async () => {
    const env = { TMDB_TOKEN: 't' };
    globalThis.fetch = async () => new Response('<html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
    assert.equal((await run(TRENDING, env)).status, 502);
    globalThis.fetch = async () => { throw new Error('network'); };
    assert.equal((await run(TRENDING, env)).status, 502);
    assert.equal(cache.puts.length, 0);
  });

  it('recovers from a good answer after an error: only the good one is stored', async () => {
    const env = { TMDB_TOKEN: 't' };
    globalThis.fetch = async () => new Response('{}', { status: 500 });
    assert.equal((await run(TRENDING, env)).status, 502);
    globalThis.fetch = async () => new Response('{"ok":true}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    assert.equal((await run(TRENDING, env)).headers.get('X-Relay-Cache'), 'MISS');
    assert.equal((await run(TRENDING, env)).headers.get('X-Relay-Cache'), 'HIT');
  });

  it('runs the rate limit before the cache lookup, so a limited client never reads the cache', async () => {
    const env = { TMDB_TOKEN: 't', RATE_BURST: fakeLimiter(1), RATE_SUSTAINED: fakeLimiter(10) };
    assert.equal((await run(TRENDING, env)).status, 200);
    cache.matches.length = 0;
    const res = await run(TRENDING, env);
    assert.equal(res.status, 429);
    assert.equal(cache.matches.length, 0);
  });

  it('keeps working if the cache itself throws', async () => {
    globalThis.caches = {
      default: { match: async () => { throw new Error('cache down'); }, put: async () => { throw new Error('cache down'); } },
    };
    const res = await run(TRENDING, { TMDB_TOKEN: 't' });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('X-Relay-Cache'), 'MISS');
  });

  it('still refuses disallowed paths and keeps the 503 when the token is missing', async () => {
    assert.equal((await run('/tmdb/trending/person/week', {})).status, 404);
    assert.equal((await run(TRENDING, {})).status, 503);
    assert.equal(cache.puts.length, 0);
  });
});

describe('append_to_response=credits (#50)', () => {
  it('passes credits through to TMDB for movie and tv details, alone or with existing values', async () => {
    const env = { TMDB_TOKEN: 't' };
    const urls = [];
    globalThis.fetch = async (u) => {
      urls.push(String(u));
      return new Response('{"ok":true}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    };
    for (const p of ['/tmdb/movie/438631?append_to_response=credits', '/tmdb/tv/1399?append_to_response=credits', '/tmdb/tv/1399?append_to_response=watch/providers,credits']) {
      const res = await worker.fetch(req(p), env, ctx);
      assert.equal(res.status, 200);
    }
    assert.equal(urls.length, 3);
    assert.ok(urls[0].includes('append_to_response=credits'));
    assert.ok(urls[1].includes('append_to_response=credits'));
    assert.ok(urls[2].includes('credits') && urls[2].includes('watch'));
  });

  it('still drops other append values, and keeps the Origin check', async () => {
    const env = { TMDB_TOKEN: 't' };
    const urls = [];
    globalThis.fetch = async (u) => {
      urls.push(String(u));
      return new Response('{"ok":true}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    };
    await worker.fetch(req('/tmdb/movie/438631?append_to_response=videos,credits'), env, ctx);
    assert.ok(urls[0].includes('append_to_response=credits'));
    assert.ok(!urls[0].includes('videos'));
    await worker.fetch(req('/tmdb/movie/438631?append_to_response=videos'), env, ctx);
    assert.ok(!urls[1].includes('append_to_response'));
    const refused = await worker.fetch(req('/tmdb/movie/438631?append_to_response=credits', { origin: 'https://evil.example' }), env, ctx);
    assert.equal(refused.status, 403);
  });
});

describe('upcoming movies (#173)', () => {
  let cache;
  beforeEach(() => {
    cache = fakeCache();
    globalThis.caches = { default: cache };
  });

  it('builds a 6-month US theatrical discover query', () => {
    const q = new URLSearchParams(workerModule.upcomingMoviesQuery('2026-12-19'));
    assert.equal(q.get('region'), 'US');
    assert.equal(q.get('with_release_type'), '3');
    assert.equal(q.get('sort_by'), 'popularity.desc');
    assert.equal(q.get('include_adult'), 'false');
    assert.equal(q.get('primary_release_date.gte'), '2026-12-19');
    assert.equal(q.get('primary_release_date.lte'), '2027-06-19');
    assert.equal(workerModule.addMonthsIso('2026-08-31', 6), '2027-02-28');
    assert.equal(workerModule.usToday(new Date('2026-12-20T02:00:00Z')), '2026-12-19');
  });

  it('asks TMDB with the fixed query, ignores caller parameters, and caches 6 hours', async () => {
    const env = { TMDB_TOKEN: 't' };
    const urls = [];
    globalThis.fetch = async (u) => {
      upstreamCalls += 1;
      urls.push(String(u));
      return new Response('{"results":[]}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    };
    const first = await run('/tmdb/upcoming-movies?region=FR&page=3', env);
    assert.equal(first.status, 200);
    assert.equal(first.headers.get('X-Relay-Cache'), 'MISS');
    assert.equal(first.headers.get('Cache-Control'), 'public, max-age=21600');
    assert.equal(first.headers.get('Access-Control-Allow-Origin'), ORIGIN);
    assert.equal(await first.text(), '{"results":[]}');
    assert.equal(urls.length, 1);
    assert.ok(urls[0].startsWith('https://api.themoviedb.org/3/discover/movie?'));
    assert.equal(urls[0].split('?')[1], workerModule.upcomingMoviesQuery(workerModule.usToday()));

    const second = await run('/tmdb/upcoming-movies', env);
    assert.equal(second.headers.get('X-Relay-Cache'), 'HIT');
    assert.equal(upstreamCalls, 1);
  });

  it('never caches errors, and keeps the token, method, and Origin checks', async () => {
    const env = { TMDB_TOKEN: 't' };
    globalThis.fetch = async () => new Response('{"status_message":"secret detail"}', { status: 500 });
    const bad = await run('/tmdb/upcoming-movies', env);
    assert.equal(bad.status, 502);
    assert.equal(cache.puts.length, 0);
    assert.equal((await run('/tmdb/upcoming-movies', {})).status, 503);
    assert.equal((await run('/tmdb/upcoming-movies', env, { method: 'POST' })).status, 405);
    assert.equal((await run('/tmdb/upcoming-movies', env, { origin: 'https://evil.example' })).status, 403);
    assert.equal((await run('/tmdb/upcoming-movies/extra', env)).status, 404);
  });
});
