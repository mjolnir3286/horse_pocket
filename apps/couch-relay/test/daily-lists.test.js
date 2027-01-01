import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import worker from '../src/worker.js';

const COUCH = '/data/couch/upcoming-releases.json';
const LOFT = '/data/loft/open-library-lists.json';
const ROUTES = [
  [COUCH, 'couch-upcoming-releases.json', 'https://couch.horsepocket.com'],
  [LOFT, 'loft-open-library-lists.json', 'https://loft.horsepocket.com'],
];

const realCaches = globalThis.caches;
const realFetch = globalThis.fetch;
const realWarn = console.warn;
let cache;
let values;
let reads;
let env;

beforeEach(() => {
  cache = new Map();
  globalThis.caches = {
    default: {
      async match(request) {
        const hit = cache.get(request.url);
        return hit ? hit.clone() : undefined;
      },
      async put(request, response) {
        cache.set(request.url, response.clone());
      },
    },
  };
  globalThis.fetch = async () => {
    assert.fail('unexpected fetch');
  };
  console.warn = () => {};
  values = new Map([
    ['couch-upcoming-releases.json', '{\n  "leads": [{ "showTitle": "Caf\u00e9" }]\n}'],
    ['loft-open-library-lists.json', '{"upcoming":{"books":[]}}'],
  ]);
  reads = [];
  env = {
    HP_DATA: {
      async get(key, type) {
        reads.push({ key, type });
        return values.has(key) ? values.get(key) : null;
      },
    },
  };
});

afterEach(() => {
  globalThis.caches = realCaches;
  globalThis.fetch = realFetch;
  console.warn = realWarn;
});

async function run(path, { origin = 'https://horsepocket.com', method = 'GET' } = {}) {
  const headers = { 'CF-Connecting-IP': '203.0.113.7' };
  if (origin) headers.Origin = origin;
  const pending = [];
  const res = await worker.fetch(new Request('https://relay.horsepocket.com' + path, { method, headers }), env, {
    waitUntil: (p) => pending.push(p),
  });
  await Promise.all(pending);
  return res;
}

describe('Daily lists', () => {
  it('serves each stored document unchanged and caches it at the edge', async () => {
    for (const [path, key, origin] of ROUTES) {
      const first = await run(path, { origin });
      assert.equal(first.status, 200);
      assert.equal(await first.text(), values.get(key));
      assert.equal(first.headers.get('Content-Type'), 'application/json; charset=utf-8');
      assert.equal(first.headers.get('Cache-Control'), 'public, max-age=3600');
      assert.equal(first.headers.get('X-Relay-Cache'), 'MISS');
      assert.equal(first.headers.get('Access-Control-Allow-Origin'), origin);
      assert.equal(first.headers.get('Vary'), 'Origin');
    }
    assert.deepEqual(reads, [
      { key: 'couch-upcoming-releases.json', type: 'text' },
      { key: 'loft-open-library-lists.json', type: 'text' },
    ]);
    assert.equal(cache.size, 2);
    for (const response of cache.values()) {
      assert.equal(response.headers.get('Cache-Control'), 'public, max-age=3600');
      assert.equal(response.headers.get('Access-Control-Allow-Origin'), null);
    }
    for (const [path, key] of ROUTES) {
      const second = await run(path + '?x=1', { origin: 'https://www.horsepocket.com' });
      assert.equal(second.status, 200);
      assert.equal(await second.text(), values.get(key));
      assert.equal(second.headers.get('X-Relay-Cache'), 'HIT');
      assert.equal(second.headers.get('Access-Control-Allow-Origin'), 'https://www.horsepocket.com');
    }
    assert.equal(reads.length, 2);
  });

  it('does not parse the stored text', async () => {
    values.set('couch-upcoming-releases.json', 'stored text, passed through as is');
    for (let i = 0; i < 2; i += 1) {
      const res = await run(COUCH);
      assert.equal(res.status, 200);
      assert.equal(await res.text(), 'stored text, passed through as is');
    }
  });

  it('returns an uncached generic 503 when a value is missing or empty', async () => {
    for (const [path, key] of ROUTES) {
      for (const value of [null, '']) {
        if (value === null) values.delete(key);
        else values.set(key, value);
        const res = await run(path);
        assert.equal(res.status, 503);
        assert.deepEqual(await res.json(), { error: 'Data unavailable' });
        assert.equal(res.headers.get('Cache-Control'), 'no-store');
        assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'https://horsepocket.com');
      }
      assert.equal(cache.size, 0);
    }
    values.set('couch-upcoming-releases.json', '{"leads":[]}');
    const after = await run(COUCH);
    assert.equal(after.status, 200);
    assert.equal(await after.text(), '{"leads":[]}');
  });

  it('returns a generic 503 when the KV read fails', async () => {
    env.HP_DATA.get = async () => {
      throw new Error('internal detail');
    };
    const res = await run(LOFT);
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { error: 'Data unavailable' });
    assert.equal(res.headers.get('Cache-Control'), 'no-store');
    assert.equal(cache.size, 0);
  });

  it('applies the origin allowlist, including to cached responses', async () => {
    await run(COUCH);
    reads.length = 0;
    for (const [path] of ROUTES) {
      for (const origin of [null, 'https://evil.example', 'http://localhost:4173']) {
        const res = await run(path, { origin });
        assert.equal(res.status, 403);
        assert.deepEqual(await res.json(), { error: 'Origin not allowed' });
        assert.equal(res.headers.get('Access-Control-Allow-Origin'), null);
      }
    }
    assert.equal(reads.length, 0);
  });

  it('allows OPTIONS and refuses other methods', async () => {
    for (const [path] of ROUTES) {
      const preflight = await run(path, { method: 'OPTIONS' });
      assert.equal(preflight.status, 204);
      assert.equal(preflight.headers.get('Access-Control-Allow-Methods'), 'GET, OPTIONS');
      for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'HEAD']) {
        const res = await run(path, { method });
        assert.equal(res.status, 405);
        assert.deepEqual(await res.json(), { error: 'Method not allowed' });
      }
    }
    assert.equal(reads.length, 0);
  });

  it('refuses other paths without reading KV', async () => {
    for (const path of ['/data', '/data/', '/data/other.json', COUCH + '/', '/data/loft/upcoming-releases.json', '/data/constructor', '/data/__proto__']) {
      const res = await run(path);
      assert.equal(res.status, 404);
    }
    assert.equal(reads.length, 0);
  });

  it('applies the shared rate limit before reading KV or the cache', async () => {
    await run(COUCH);
    reads.length = 0;
    env.RATE_BURST = { limit: async () => ({ success: false }) };
    const res = await run(COUCH);
    assert.equal(res.status, 429);
    assert.equal(res.headers.get('Retry-After'), '10');
    assert.equal(reads.length, 0);
  });

  it('serves from KV when the edge cache fails', async () => {
    globalThis.caches = {
      default: {
        match: async () => { throw new Error('cache read'); },
        put: async () => { throw new Error('cache write'); },
      },
    };
    const res = await run(LOFT);
    assert.equal(res.status, 200);
    assert.equal(await res.text(), values.get('loft-open-library-lists.json'));
  });
});
