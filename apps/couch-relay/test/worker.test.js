import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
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

beforeEach(() => {
  upstreamCalls = 0;
  // No cache, and a fake TMDB.
  globalThis.caches = { default: { match: async () => undefined, put: async () => undefined } };
  globalThis.fetch = async () => {
    upstreamCalls += 1;
    return new Response('{"ok":true}', { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
});

afterEach(() => {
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
