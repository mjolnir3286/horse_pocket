import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import worker from '../src/worker.js';

const ORIGIN = 'https://horsepocket.com';
const BASE = 'https://couch-relay.example.workers.dev';
// A made-up value. The real key is only ever a Worker secret.
const FAKE_KEY = 'fake-usda-key-for-tests-0000';
const ENV = { USDA_API_KEY: FAKE_KEY };

const realFetch = globalThis.fetch;
const realCaches = globalThis.caches;
const realWarn = console.warn;
const realError = console.error;
let upstream; // recorded calls
let respond; // (call) => Response
let logs;

function fakeCache() {
  const store = new Map();
  const puts = [];
  return {
    store,
    puts,
    async match(request) {
      const hit = store.get(request.url);
      return hit ? hit.clone() : undefined;
    },
    async put(request, response) {
      puts.push({ url: request.url, cacheControl: response.headers.get('Cache-Control') });
      store.set(request.url, response.clone());
    },
  };
}

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });

const N = (nutrientNumber, unitName, value) => ({ nutrientNumber, unitName, value });

const BRANDED = {
  fdcId: 111111,
  description: 'OAT CEREAL',
  dataType: 'Branded',
  brandOwner: 'Example Foods Inc.',
  brandName: 'EXAMPLE',
  gtinUpc: '012345678905',
  servingSize: 40,
  servingSizeUnit: 'g',
  householdServingFullText: '1 cup',
  ignoredField: 'should not pass through',
  foodNutrients: [
    N('208', 'KCAL', 375),
    N('203', 'G', 10),
    N('204', 'G', 5),
    N('205', 'G', 70),
    N('269', 'G', 12.5),
    N('291', 'G', 8),
    N('307', 'MG', 400),
    N('606', 'G', 1),
    N('601', 'MG', 0),
    N('268', 'KJ', 1569),
  ],
};
const FOUNDATION = {
  fdcId: 222222,
  description: 'Apples, raw',
  dataType: 'Foundation',
  foodNutrients: [N('957', 'KCAL', 52), N('203', 'G', 0.26), N('269.3', 'G', 10.4)],
};
const MILK = {
  fdcId: 333333,
  description: 'MILK',
  dataType: 'Branded',
  gtinUpc: '0012345678905',
  servingSize: 240,
  servingSizeUnit: 'ml',
  foodNutrients: [N('208', 'KCAL', 60)],
};

async function run(path, { env = ENV, origin = ORIGIN, method = 'GET', ip = '203.0.113.7' } = {}) {
  const pending = [];
  const headers = { 'CF-Connecting-IP': ip };
  if (origin) headers.Origin = origin;
  const res = await worker.fetch(new Request(`${BASE}${path}`, { method, headers }), env, {
    waitUntil: (p) => pending.push(p),
  });
  await Promise.all(pending);
  return res;
}

let cache;
beforeEach(() => {
  upstream = [];
  logs = [];
  cache = fakeCache();
  globalThis.caches = { default: cache };
  console.warn = (...a) => logs.push(a);
  console.error = (...a) => logs.push(a);
  respond = () => json({ totalHits: 0, foods: [] });
  globalThis.fetch = async (url, init = {}) => {
    const call = { url: String(url), method: init.method, headers: init.headers, body: init.body ? JSON.parse(init.body) : null };
    upstream.push(call);
    return respond(call);
  };
});
afterEach(() => {
  globalThis.fetch = realFetch;
  globalThis.caches = realCaches;
  console.warn = realWarn;
  console.error = realError;
});

describe('/usda/search', () => {
  it('asks FDC with the key in X-Api-Key (never the URL), whitelisted types, and a small page', async () => {
    respond = () => json({ totalHits: 51, foods: [BRANDED, FOUNDATION] });
    const res = await run('/usda/search?q=Oat%20Cereal&page=2&pageSize=500&dataType=Branded&api_key=evil');
    assert.equal(res.status, 200);
    assert.equal(upstream.length, 1);
    const c = upstream[0];
    assert.equal(c.url, 'https://api.nal.usda.gov/fdc/v1/foods/search');
    assert.equal(c.method, 'POST');
    assert.equal(c.headers['X-Api-Key'], FAKE_KEY);
    assert.ok(!c.url.includes(FAKE_KEY) && !c.url.includes('evil'));
    assert.deepEqual(c.body, {
      query: 'oat cereal',
      dataType: ['Branded', 'Foundation', 'SR Legacy', 'Survey (FNDDS)'],
      pageSize: 25,
      pageNumber: 2,
    });
  });

  it('returns the trimmed shape with Shed nutrient keys, per 100 g and per serving', async () => {
    respond = () => json({ totalHits: 51, foods: [BRANDED, FOUNDATION, MILK] });
    const res = await run('/usda/search?q=oat');
    const body = await res.json();
    assert.equal(body.totalHits, 51);
    assert.equal(body.page, 1);
    assert.equal(body.pageSize, 25);
    assert.equal(body.totalPages, 3);
    assert.equal(body.foods.length, 3);
    const [b, f, m] = body.foods;
    assert.deepEqual(b, {
      fdcId: 111111,
      description: 'OAT CEREAL',
      brandOwner: 'Example Foods Inc.',
      brandName: 'EXAMPLE',
      gtinUpc: '012345678905',
      dataType: 'Branded',
      servingSize: 40,
      servingSizeUnit: 'g',
      householdServingFullText: '1 cup',
      servingGrams: 40,
      per100g: { calories: 375, fat: 5, satFat: 1, cholesterol: 0, sodium: 400, carbs: 70, fiber: 8, sugar: 12.5, protein: 10 },
      perServing: { calories: 150, fat: 2, satFat: 0.4, cholesterol: 0, sodium: 160, carbs: 28, fiber: 3.2, sugar: 5, protein: 4 },
    });
    // Foundation: no serving info, energy from the 957 fallback, other nutrients unknown (null).
    assert.equal(f.servingGrams, null);
    assert.equal(f.perServing, null);
    assert.equal(f.brandOwner, null);
    assert.equal(f.gtinUpc, null);
    assert.equal(f.per100g.calories, 52);
    assert.equal(f.per100g.protein, 0.3);
    assert.equal(f.per100g.sugar, 10.4);
    assert.equal(f.per100g.sodium, null);
    // Milliliter servings have no gram weight, so no per-serving numbers are invented.
    assert.equal(m.servingSizeUnit, 'ml');
    assert.equal(m.servingGrams, null);
    assert.equal(m.perServing, null);
    assert.ok(!('ignoredField' in b));
  });

  it('passes packageWeight through, trimmed and capped at 60 characters, and omits it when missing (#199)', async () => {
    const long = '  12   fl oz/355 mL  ' + 'x'.repeat(80);
    respond = () =>
      json({
        totalHits: 4,
        foods: [
          { ...BRANDED, packageWeight: ' 12 fl oz/355 mL ' },
          { ...FOUNDATION, packageWeight: long },
          { ...MILK, packageWeight: '   ' },
          { ...MILK, fdcId: 444444, packageWeight: 12 },
        ],
      });
    const body = await (await run('/usda/search?q=oat')).json();
    const [b, f, m, n] = body.foods;
    assert.equal(b.packageWeight, '12 fl oz/355 mL');
    assert.equal(f.packageWeight.length, 60);
    assert.ok(f.packageWeight.startsWith('12 fl oz/355 mL x'));
    assert.ok(!('packageWeight' in m), 'blank packageWeight is omitted');
    assert.ok(!('packageWeight' in n), 'non-string packageWeight is omitted');
  });

  it('passes packageWeight through on the barcode route (#199)', async () => {
    respond = () => json({ totalHits: 1, foods: [{ ...BRANDED, packageWeight: '16 oz' }] });
    const body = await (await run('/usda/upc/012345678905')).json();
    assert.equal(body.food.packageWeight, '16 oz');
    respond = () => json({ totalHits: 1, foods: [{ ...MILK, gtinUpc: '999999999999' }] }); // a different code, so not the cached hit above
    const plain = await (await run('/usda/upc/999999999999')).json();
    assert.ok(!('packageWeight' in plain.food));
  });

  it('does not take kJ or a wrong unit as kcal', async () => {
    respond = () => json({ totalHits: 1, foods: [{ fdcId: 5, description: 'X', foodNutrients: [N('208', 'KJ', 999)] }] });
    const body = await (await run('/usda/search?q=x')).json();
    assert.equal(body.foods[0].per100g.calories, null);
  });

  it('defaults to page 1 and handles an empty result', async () => {
    const body = await (await run('/usda/search?q=zzzz')).json();
    assert.deepEqual(body, { totalHits: 0, page: 1, pageSize: 25, totalPages: 0, foods: [] });
    assert.equal(upstream[0].body.pageNumber, 1);
  });

  it('skips malformed foods and tolerates a strange upstream body', async () => {
    respond = () => json({ totalHits: 'many', foods: [null, 5, { description: 'no id' }, { fdcId: -1 }, FOUNDATION] });
    const body = await (await run('/usda/search?q=apple')).json();
    assert.equal(body.totalHits, 0);
    assert.deepEqual(body.foods.map((f) => f.fdcId), [222222]);
  });

  for (const [name, path] of [
    ['missing q', '/usda/search'],
    ['blank q', '/usda/search?q=%20%20'],
    ['q over 100 characters', `/usda/search?q=${'a'.repeat(101)}`],
    ['control characters in q', '/usda/search?q=a%00b'],
  ]) {
    it(`rejects ${name} with 400 and never calls USDA`, async () => {
      const res = await run(path);
      assert.equal(res.status, 400);
      assert.deepEqual(await res.json(), { error: 'Invalid search text' });
      assert.equal(upstream.length, 0);
    });
  }

  for (const page of ['0', '21', '-1', 'abc', '1.5', '001', '']) {
    it(`rejects page=${JSON.stringify(page)} with 400`, async () => {
      const res = await run(`/usda/search?q=oat&page=${page}`);
      assert.equal(res.status, 400);
      assert.deepEqual(await res.json(), { error: 'Invalid page' });
      assert.equal(upstream.length, 0);
    });
  }

  it('caches for 1 hour, shares one entry across case, spacing and extra params, and skips USDA on a HIT', async () => {
    respond = () => json({ totalHits: 1, foods: [FOUNDATION] });
    const first = await run('/usda/search?q=Apple');
    assert.equal(first.headers.get('X-Relay-Cache'), 'MISS');
    assert.equal(first.headers.get('Cache-Control'), 'public, max-age=3600');
    assert.equal(cache.puts.length, 1);
    assert.equal(cache.puts[0].cacheControl, 'public, max-age=3600');
    const second = await run('/usda/search?junk=1&q=%20apple%20&page=1');
    assert.equal(second.headers.get('X-Relay-Cache'), 'HIT');
    assert.equal(upstream.length, 1);
    assert.deepEqual(await second.json(), await first.json());
    // A different page is a different entry.
    await run('/usda/search?q=apple&page=2');
    assert.equal(upstream.length, 2);
  });

  it('keeps the key out of the cache key', async () => {
    await run('/usda/search?q=apple');
    for (const url of cache.store.keys()) assert.ok(!url.includes(FAKE_KEY));
  });
});

describe('/usda/upc/<digits>', () => {
  it('returns the exact gtinUpc match, ignoring near matches', async () => {
    respond = () => json({ totalHits: 2, foods: [{ ...BRANDED, fdcId: 9, gtinUpc: '012345678900' }, BRANDED] });
    const res = await run('/usda/upc/012345678905');
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.food.fdcId, 111111);
    assert.equal(body.food.gtinUpc, '012345678905');
    assert.equal(body.food.per100g.calories, 375);
    assert.equal(upstream.length, 1);
    assert.deepEqual(upstream[0].body, { query: '012345678905', dataType: ['Branded'], pageSize: 25, pageNumber: 1 });
    assert.equal(upstream[0].headers['X-Api-Key'], FAKE_KEY);
  });

  it('matches across UPC-A, EAN-13 and GTIN-14 forms of one code', async () => {
    respond = () => json({ totalHits: 1, foods: [MILK] }); // stored as 0012345678905
    const res = await run('/usda/upc/12345678905'); // 11 digits, no zeros
    assert.equal(res.status, 200);
    assert.equal((await res.json()).food.fdcId, 333333);
  });

  it('retries zero-padded forms when the first search finds nothing', async () => {
    respond = (call) =>
      call.body.query === '0012345678905' ? json({ totalHits: 1, foods: [MILK] }) : json({ totalHits: 0, foods: [] });
    const res = await run('/usda/upc/12345678905');
    assert.equal(res.status, 200);
    assert.deepEqual(upstream.map((c) => c.body.query), ['12345678905', '012345678905', '0012345678905']);
  });

  it('returns a 404 JSON error when nothing matches exactly, and caches the miss for 6 hours (#199)', async () => {
    respond = () => json({ totalHits: 1, foods: [{ ...BRANDED, gtinUpc: '999999999999' }] });
    const res = await run('/usda/upc/012345678905');
    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), { error: 'Not found' });
    assert.equal(res.headers.get('Cache-Control'), 'public, max-age=21600');
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);
    assert.equal(res.headers.get('X-Relay-Cache'), 'MISS');
    assert.equal(cache.puts.length, 1);
    assert.equal(cache.puts[0].url, 'https://couch-relay.cache/usda/upc/12345678905');
    assert.equal(cache.puts[0].cacheControl, 'public, max-age=21600');
    assert.ok(upstream.length <= 4);
  });

  it('serves a cached miss as the same 404 without calling USDA, across zero-padded forms (#199)', async () => {
    respond = () => json({ totalHits: 0, foods: [] });
    await run('/usda/upc/012345678905');
    const calls = upstream.length;
    assert.ok(calls >= 1);
    for (const code of ['012345678905', '0012345678905', '12345678905']) {
      const res = await run(`/usda/upc/${code}`);
      assert.equal(res.status, 404, code);
      assert.deepEqual(await res.json(), { error: 'Not found' });
      assert.equal(res.headers.get('Cache-Control'), 'public, max-age=21600');
      assert.equal(res.headers.get('X-Relay-Cache'), 'HIT');
      assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);
    }
    assert.equal(upstream.length, calls);
    // The stored entry is an internal 200 marker, never sent to clients.
    const stored = await cache.store.get('https://couch-relay.cache/usda/upc/12345678905').clone().json();
    assert.deepEqual(stored, { relayCache: 'usda-upc-miss' });
  });

  it('does not cache a USDA error or 429 on the barcode route, so the next lookup tries USDA again (#199)', async () => {
    for (const [status, expected] of [[500, 502], [429, 429]]) {
      cache.store.clear();
      cache.puts.length = 0;
      upstream.length = 0;
      respond = () => new Response('upstream down', { status });
      const res = await run('/usda/upc/012345678905');
      assert.equal(res.status, expected);
      assert.equal(res.headers.get('Cache-Control'), 'no-store');
      assert.equal(cache.puts.length, 0);
      respond = () => json({ totalHits: 1, foods: [BRANDED] });
      const again = await run('/usda/upc/012345678905');
      assert.equal(again.status, 200);
    }
    // A network failure (timeout) is a 502 and is not cached either.
    cache.store.clear();
    cache.puts.length = 0;
    const mocked = globalThis.fetch;
    globalThis.fetch = async () => {
      throw new Error('timeout');
    };
    const res = await run('/usda/upc/012345678905');
    assert.equal(res.status, 502);
    assert.equal(cache.puts.length, 0);
    globalThis.fetch = mocked;
  });

  it('a cached miss for one barcode does not affect another barcode, and a hit is still 24 hours (#199)', async () => {
    respond = () => json({ totalHits: 0, foods: [] });
    assert.equal((await run('/usda/upc/012345678905')).status, 404);
    respond = () => json({ totalHits: 1, foods: [{ ...MILK, gtinUpc: '999999999999' }] });
    const hit = await run('/usda/upc/999999999999');
    assert.equal(hit.status, 200);
    assert.equal(hit.headers.get('Cache-Control'), 'public, max-age=86400');
    assert.equal((await hit.json()).food.fdcId, 333333);
  });

  for (const bad of ['1234567', '123456789012345', 'abc12345678', '1234-5678', '12345678a']) {
    it(`rejects ${bad} with 400 and never calls USDA`, async () => {
      const res = await run(`/usda/upc/${bad}`);
      assert.equal(res.status, 400);
      assert.deepEqual(await res.json(), { error: 'Invalid barcode' });
      assert.equal(upstream.length, 0);
    });
  }

  it('caches a hit for 24 hours under one key for every zero-padded form', async () => {
    respond = () => json({ totalHits: 1, foods: [BRANDED] });
    const first = await run('/usda/upc/012345678905');
    assert.equal(first.headers.get('Cache-Control'), 'public, max-age=86400');
    assert.equal(first.headers.get('X-Relay-Cache'), 'MISS');
    assert.equal(cache.puts[0].cacheControl, 'public, max-age=86400');
    const second = await run('/usda/upc/0012345678905');
    assert.equal(second.headers.get('X-Relay-Cache'), 'HIT');
    assert.equal(upstream.length, 1);
    assert.deepEqual(await second.json(), await first.json());
  });
});

describe('/usda errors, secret, and fences', () => {
  it('returns 503 when the secret is not set, without calling USDA', async () => {
    const res = await run('/usda/search?q=oat', { env: {} });
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { error: 'Relay not configured' });
    assert.equal(upstream.length, 0);
  });

  it('turns every upstream failure into a generic error, without leaking the upstream body or key', async () => {
    const leak = `secret detail api_key=${FAKE_KEY}`;
    for (const [status, expected] of [[400, 502], [403, 502], [404, 502], [429, 429], [500, 502], [503, 502]]) {
      respond = () => new Response(leak, { status, headers: { 'Content-Type': 'text/plain' } });
      for (const path of ['/usda/search?q=oat', '/usda/upc/012345678905']) {
        const res = await run(path);
        assert.equal(res.status, expected, `${status} ${path}`);
        const text = await res.text();
        assert.ok(!text.includes('secret detail') && !text.includes(FAKE_KEY));
        assert.ok(JSON.parse(text).error);
        assert.equal(res.headers.get('Cache-Control'), 'no-store');
      }
    }
    assert.equal(cache.puts.length, 0);
    assert.ok(!JSON.stringify(logs).includes(FAKE_KEY));
  });

  it('returns 502 on a network failure, a non-JSON 200, and a broken JSON 200, and caches none of them', async () => {
    globalThis.fetch = async () => {
      throw new Error(`boom ${FAKE_KEY}`);
    };
    let res = await run('/usda/search?q=oat');
    assert.equal(res.status, 502);
    assert.ok(!(await res.text()).includes(FAKE_KEY));
    globalThis.fetch = async () => new Response('<html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
    assert.equal((await run('/usda/search?q=oat')).status, 502);
    globalThis.fetch = async () => new Response('{bad', { status: 200, headers: { 'Content-Type': 'application/json' } });
    assert.equal((await run('/usda/search?q=oat')).status, 502);
    assert.equal(cache.puts.length, 0);
  });

  it('keeps the Origin allowlist: no or wrong Origin is 403 before anything else', async () => {
    for (const origin of [null, 'https://evil.example', 'https://horsepocket.com.evil.example']) {
      const res = await run('/usda/search?q=oat', { origin });
      assert.equal(res.status, 403);
    }
    assert.equal(upstream.length, 0);
  });

  it('allows the production origins, including the app subdomains, with CORS headers', async () => {
    for (const origin of [
      'https://mjolnir3286.github.io',
      'https://horsepocket.com',
      'https://www.horsepocket.com',
      'https://couch.horsepocket.com',
      'https://shed.horsepocket.com',
      'https://loft.horsepocket.com',
    ]) {
      const res = await run('/usda/search?q=oat', { origin });
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('Access-Control-Allow-Origin'), origin);
      assert.equal(res.headers.get('Content-Type'), 'application/json; charset=utf-8');
    }
  });

  it('answers OPTIONS preflight, and refuses POST, PUT and DELETE with 405', async () => {
    assert.equal((await run('/usda/search?q=oat', { method: 'OPTIONS' })).status, 204);
    for (const method of ['POST', 'PUT', 'DELETE']) {
      assert.equal((await run('/usda/search?q=oat', { method })).status, 405);
    }
    assert.equal(upstream.length, 0);
  });

  it('404s any other /usda path, including /usda/food/<id>', async () => {
    for (const path of ['/usda/', '/usda/food/123', '/usda/search/extra', '/usda/upc', '/usda/upc/123456789012/x']) {
      const res = await run(path);
      assert.equal(res.status, 404, path);
    }
    assert.equal(upstream.length, 0);
  });

  it('applies the shared rate limit before routing, so /usda cannot be used to bypass it', async () => {
    const limiter = { async limit() { return { success: false }; } };
    const res = await run('/usda/search?q=oat', { env: { ...ENV, RATE_BURST: limiter } });
    assert.equal(res.status, 429);
    assert.equal(res.headers.get('Retry-After'), '10');
    assert.equal(upstream.length, 0);
  });

  it('never sends the TMDB token to USDA, and /tmdb never needs the USDA key', async () => {
    await run('/usda/search?q=oat', { env: { USDA_API_KEY: FAKE_KEY, TMDB_TOKEN: 'fake-tmdb' } });
    assert.ok(!JSON.stringify(upstream[0].headers).includes('fake-tmdb'));
    upstream.length = 0;
    respond = () => json({ ok: true });
    const res = await run('/tmdb/configuration', { env: { TMDB_TOKEN: 'fake-tmdb' } });
    assert.equal(res.status, 200);
    assert.equal(upstream[0].headers.Authorization, 'Bearer fake-tmdb');
    assert.ok(!('X-Api-Key' in upstream[0].headers));
  });
});
