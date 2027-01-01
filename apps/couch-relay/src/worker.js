/**
 * Horse Pocket relay (Cloudflare Worker, free plan). Named couch-relay because Couch came first.
 *
 * Couch (a static site on GitHub Pages) calls this Worker instead of TMDB,
 * so the TMDB read access token never ships to browsers. Shed calls the /usda/... routes in the same way,
 * so the USDA FoodData Central key (USDA_API_KEY, a Worker secret) never ships to browsers either.
 *
 * - GET only, a short allowlist of TMDB v3 read endpoints, under /tmdb/...
 * - Query parameters are allowlisted too; anything else is dropped.
 * - CORS only for an exact-match set of production origins: https://mjolnir3286.github.io
 *   (kept during the move), https://horsepocket.com, https://www.horsepocket.com, and the
 *   app subdomains https://couch.horsepocket.com, https://shed.horsepocket.com, and
 *   https://loft.horsepocket.com (#228).
 *   http://localhost:* / 127.0.0.1:* are allowed only when the ALLOW_LOCAL_ORIGINS var is "true"
 *   (local dev; off by default and in production).
 *   Requests without an allowed Origin are refused with 403.
 * - Adds `Authorization: Bearer <TMDB_TOKEN>` (Worker secret) server-side.
 * - Edge cache (Workers Cache API, free, per data center): every allowed route is stored, so only the first
 *   request in a window reaches TMDB. Discover and trending are kept for 4 hours; search for 1 hour; title
 *   details, recommendations, external ids, watch providers (including season providers), and configuration
 *   for 24 hours. Errors are never cached. The Cache-Control max-age matches the edge TTL.
 * - Discover and trending have their own strict parameter rules (see ROUTE_PARAMS).
 * - /tmdb/upcoming-movies (#173) takes no parameters and asks TMDB /discover/movie for US theatrical releases
 *   (region=US, with_release_type=3, popularity.desc) from today to 6 months out. Cached 6 hours.
 * - Per-client rate limit (Workers Rate Limiting bindings RATE_BURST and RATE_SUSTAINED, free plan),
 *   checked once for every request that passes the Origin check, before routing and before the cache lookup.
 *   Too many requests get a generic 429. A limiter error and every blocked request are logged (no IPs, no token). Weight lets a later, costlier route (for example /fdc/...) use up more of the same allowance.
 * - /usda/search and /usda/upc/<digits> (see handleUsda): GET only, strict input checks, the key sent in the
 *   X-Api-Key header, and a trimmed JSON shape (with optional packageWeight, #199). They share the Origin
 *   check, CORS, and rate limit above. Barcode hits are cached 24 hours; a barcode not-found is cached 6 hours
 *   (#199) as an internal 200 marker and still answered as 404. USDA errors and 429s are never cached.
 * - Returns only TMDB's JSON body for 200s. Other upstream statuses become a generic JSON error
 *   (404 stays 404, 429 stays 429, everything else is 502) so TMDB error details never pass through.
 */

const TMDB_BASE = 'https://api.themoviedb.org/3';
const PROD_ORIGINS = new Set([
  'https://mjolnir3286.github.io',
  'https://horsepocket.com',
  'https://www.horsepocket.com',
  'https://couch.horsepocket.com',
  'https://shed.horsepocket.com',
  'https://loft.horsepocket.com',
]);
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;

// [path regex, edge and browser cache seconds]
// Every allowed route is stored in the Workers Cache API (free, per data center). Errors are never cached.
const HOUR = 60 * 60;
const DAY = 24 * HOUR;
const ROUTES = [
  [/^\/search\/(multi|movie|tv)$/, 1 * HOUR],
  [/^\/(movie|tv)\/\d{1,9}$/, DAY],
  [/^\/(movie|tv)\/\d{1,9}\/watch\/providers$/, DAY],
  [/^\/tv\/\d{1,9}\/external_ids$/, DAY],
  [/^\/tv\/\d{1,9}\/season\/\d{1,3}\/watch\/providers$/, DAY],
  [/^\/(movie|tv)\/\d{1,9}\/recommendations$/, DAY],
  [/^\/discover\/(movie|tv)$/, 4 * HOUR],
  [/^\/trending\/(all|movie|tv)\/week$/, 4 * HOUR],
  [/^\/configuration$/, DAY],
];

const ALLOWED_PARAMS = new Set([
  'query',
  'page',
  'language',
  'region',
  'include_adult',
  'watch_region',
  'with_watch_providers',
  'with_watch_monetization_types',
  'sort_by',
  'vote_count.gte',
  'append_to_response',
]);
const ALLOWED_APPEND = new Set(['watch/providers', 'external_ids', 'credits']);

// Per-route parameter rules: only these keys, and each value must pass its check.
const MONETIZATION = new Set(['flatrate', 'free', 'ads']);
const DISCOVER_PARAMS = {
  watch_region: (v) => v === 'US',
  with_watch_providers: (v) => /^\d{1,6}(\|\d{1,6}){0,9}$/.test(v),
  with_watch_monetization_types: (v) => v.split('|').every((t) => MONETIZATION.has(t)),
  sort_by: (v) => v === 'popularity.desc',
  include_adult: (v) => v === 'false',
  language: (v) => v === 'en-US',
  page: (v) => /^[1-5]$/.test(v),
  'vote_count.gte': (v) => /^\d{1,5}$/.test(v),
};
const TRENDING_PARAMS = {
  language: (v) => v === 'en-US',
  page: (v) => /^[1-5]$/.test(v),
};
const ROUTE_PARAMS = [
  [/^\/discover\/(movie|tv)$/, DISCOVER_PARAMS],
  [/^\/trending\//, TRENDING_PARAMS],
];

// Rate limit. Both limits are per client and, in Cloudflare's design, per Cloudflare location.
// The numbers live in wrangler.toml; the retry hint only has to match the window length.
const RETRY_AFTER = { RATE_BURST: '10', RATE_SUSTAINED: '60' };
const RATE_BINDINGS = ['RATE_BURST', 'RATE_SUSTAINED'];

/**
 * Who is calling. Cloudflare sets CF-Connecting-IP on every request it proxies, and a caller cannot
 * override it. IPv6 callers are grouped by their /64 so rotating addresses inside one network share a bucket.
 */
export function clientKey(request) {
  const ip = (request.headers.get('CF-Connecting-IP') || '').trim().toLowerCase();
  if (!ip) return 'ip:unknown';
  if (!ip.includes(':')) return `ip:${ip}`;
  const [head, tail = ''] = ip.split('::');
  const headParts = head ? head.split(':') : [];
  const tailParts = tail ? tail.split(':') : [];
  const missing = ip.includes('::') ? Math.max(0, 8 - headParts.length - tailParts.length) : 0;
  const groups = [...headParts, ...Array(missing).fill('0'), ...tailParts];
  return `ip:${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':')}`;
}

/**
 * Returns null when the request may go on, or the name of the limit that was hit.
 * weight (default 1) is how much this request costs against the allowance. A missing binding (an older
 * deploy, a test, or local dev without one) or a limiter error lets the request through: Couch staying up
 * matters more than the limit, and nothing here can cost money.
 */
export async function checkRateLimit(request, env, weight = 1) {
  const key = clientKey(request);
  for (const name of RATE_BINDINGS) {
    const limiter = env?.[name];
    if (!limiter || typeof limiter.limit !== 'function') continue;
    try {
      const { success } = await limiter.limit({ key, delta: weight });
      if (!success) return name;
    } catch (err) {
      // Fail open, but say so: a silent catch hides a limiter that never works. Binding name and a short
      // message only (no key, no IP, no token).
      console.error({ event: 'rate_limit_error', binding: name, message: String(err?.message ?? err).slice(0, 200) });
    }
  }
  return null;
}

function isAllowedOrigin(origin, env) {
  if (!origin) return false;
  if (PROD_ORIGINS.has(origin)) return true;
  return env?.ALLOW_LOCAL_ORIGINS === 'true' && LOCAL_ORIGIN.test(origin);
}

function upstreamError(status, origin) {
  if (status === 404) return jsonError(404, 'Not found', origin);
  if (status === 429) return jsonError(429, 'Rate limited, try again later', origin);
  return jsonError(502, 'Upstream error', origin);
}

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    // Lets Couch (and a person debugging) read HIT or MISS. It says nothing sensitive.
    'Access-Control-Expose-Headers': 'X-Relay-Cache',
    Vary: 'Origin',
  };
}

function jsonError(status, message, origin, extraHeaders) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extraHeaders };
  if (origin) Object.assign(headers, corsHeaders(origin));
  return new Response(JSON.stringify({ error: message }), { status, headers });
}

function sanitizeStrict(searchParams, rules) {
  const out = new URLSearchParams();
  for (const [key, value] of searchParams) {
    const check = rules[key];
    if (!check || value.length > 200 || out.has(key) || !check(value)) continue;
    out.set(key, value);
  }
  out.sort();
  return out;
}

function sanitizeQuery(searchParams, tmdbPath = '') {
  const strict = ROUTE_PARAMS.find(([re]) => re.test(tmdbPath));
  if (strict) return sanitizeStrict(searchParams, strict[1]);
  const out = new URLSearchParams();
  for (const [key, value] of searchParams) {
    if (!ALLOWED_PARAMS.has(key) || value.length > 200 || out.has(key)) continue;
    if (key === 'append_to_response') {
      const parts = value.split(',').filter((p) => ALLOWED_APPEND.has(p));
      if (parts.length) out.set(key, parts.join(','));
      continue;
    }
    out.set(key, value);
  }
  // Stable order so equivalent requests share a cache entry.
  out.sort();
  return out;
}

// ---------------------------------------------------------------------------------------------------------
// USDA FoodData Central (Shed's food search and barcode lookup). Public-domain data (CC0).
// ---------------------------------------------------------------------------------------------------------
const USDA_BASE = 'https://api.nal.usda.gov/fdc/v1';
const USDA_DATA_TYPES = ['Branded', 'Foundation', 'SR Legacy', 'Survey (FNDDS)'];
const USDA_PAGE_SIZE = 25;
const USDA_MAX_PAGE = 20;
const USDA_SEARCH_TTL = 1 * HOUR;
const USDA_UPC_TTL = DAY;
// A barcode miss (#199) is remembered at the edge for 6 hours, so repeat scans of a code USDA lacks
// (up to 4 USDA calls each) don't spend the shared key's hourly allowance.
const USDA_UPC_MISS_TTL = 6 * HOUR;
const USDA_UPC_PADS = [12, 13, 14];

// Nutrients Shed stores (apps/shed/src/lib/nutrition.ts). FDC nutrient numbers; the first match wins.
// 957 and 958 are the Atwater energy values some Foundation foods use when 208 is absent.
const USDA_NUTRIENTS = {
  calories: { numbers: ['208', '957', '958'], unit: 'KCAL' },
  fat: { numbers: ['204'], unit: 'G' },
  satFat: { numbers: ['606'], unit: 'G' },
  cholesterol: { numbers: ['601'], unit: 'MG' },
  sodium: { numbers: ['307'], unit: 'MG' },
  carbs: { numbers: ['205'], unit: 'G' },
  fiber: { numbers: ['291'], unit: 'G' },
  sugar: { numbers: ['269', '269.3'], unit: 'G' },
  protein: { numbers: ['203'], unit: 'G' },
};

function cleanText(value, max = 200) {
  if (typeof value !== 'string') return null;
  // eslint-disable-next-line no-control-regex -- intentionally matches control characters
  const t = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return t ? t.slice(0, max) : null;
}

function finiteOrNull(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

// Same precision Shed uses for label values: whole kcal, mg; one decimal for grams.
function roundNutrient(key, value) {
  if (key === 'calories' || key === 'sodium' || key === 'cholesterol') return Math.round(value);
  return Math.round(value * 10) / 10;
}

/** FDC lists nutrients per 100 g (per 100 ml for some drinks). Returns Shed's nutrient keys, null when unknown. */
function nutrientsPer100(foodNutrients) {
  const list = Array.isArray(foodNutrients) ? foodNutrients : [];
  const out = {};
  for (const [key, rule] of Object.entries(USDA_NUTRIENTS)) {
    let found = null;
    for (const number of rule.numbers) {
      const n = list.find((x) => x && String(x.nutrientNumber) === number && String(x.unitName || '').toUpperCase() === rule.unit);
      const v = finiteOrNull(n?.value);
      if (v !== null) {
        found = roundNutrient(key, v);
        break;
      }
    }
    out[key] = found;
  }
  return out;
}

/** Per-serving values when the serving is given in grams; null otherwise (milliliters and missing sizes). */
function servingGramsOf(size, unit) {
  const u = String(unit || '').toLowerCase();
  const n = finiteOrNull(size);
  if (n === null || n <= 0) return null;
  if (u === 'g' || u === 'grm') return n;
  return null;
}

function packageWeightField(value) {
  const packageWeight = cleanText(value, 60);
  return packageWeight ? { packageWeight } : {};
}

/**
 * Stored edge entry for a barcode miss. It is a 200 with this marker body, because the Workers Cache API
 * only guarantees storage for 200s; the client still gets today's 404 {"error":"Not found"}.
 */
const UPC_MISS_MARKER = JSON.stringify({ relayCache: 'usda-upc-miss' });

function isUpcMissMarker(body) {
  try {
    return JSON.parse(body)?.relayCache === 'usda-upc-miss';
  } catch {
    return false;
  }
}

function trimFood(f) {
  if (!f || typeof f !== 'object') return null;
  const fdcId = Number(f.fdcId);
  if (!Number.isInteger(fdcId) || fdcId <= 0) return null;
  const per100g = nutrientsPer100(f.foodNutrients);
  const servingSize = finiteOrNull(f.servingSize);
  const servingSizeUnit = cleanText(f.servingSizeUnit, 20);
  const servingGrams = servingGramsOf(f.servingSize, f.servingSizeUnit);
  let perServing = null;
  if (servingGrams !== null) {
    perServing = {};
    for (const key of Object.keys(per100g)) {
      perServing[key] = per100g[key] === null ? null : roundNutrient(key, (per100g[key] * servingGrams) / 100);
    }
  }
  return {
    fdcId,
    description: cleanText(f.description),
    brandOwner: cleanText(f.brandOwner),
    brandName: cleanText(f.brandName),
    gtinUpc: /^\d{8,14}$/.test(String(f.gtinUpc ?? '')) ? String(f.gtinUpc) : null,
    dataType: cleanText(f.dataType, 40),
    servingSize,
    servingSizeUnit,
    householdServingFullText: cleanText(f.householdServingFullText),
    // Optional (#199): USDA's package size text, for example "12 fl oz/355 mL". Left out when missing,
    // so older cached entries and clients see the same shape as before.
    ...packageWeightField(f.packageWeight),
    servingGrams,
    per100g,
    perServing,
  };
}

function trimFoods(list) {
  return (Array.isArray(list) ? list : []).map(trimFood).filter(Boolean);
}

/** Search text: 1 to 100 characters after trimming, no control characters. Lowercased so case shares a cache entry. */
function cleanSearchText(value) {
  if (typeof value !== 'string') return null;
  // eslint-disable-next-line no-control-regex -- intentionally matches control characters
  if (/[\u0000-\u001f\u007f]/.test(value)) return null;
  const t = value.replace(/\s+/g, ' ').trim().toLowerCase();
  return t.length >= 1 && t.length <= 100 ? t : null;
}

/** Same barcode with leading zeros removed, so a UPC-A, EAN-13, and GTIN-14 of one product compare equal. */
function stripZeros(digits) {
  return digits.replace(/^0+/, '') || '0';
}

function upcCandidates(digits) {
  const out = [digits];
  for (const len of USDA_UPC_PADS) {
    if (digits.length < len) out.push(digits.padStart(len, '0'));
  }
  return [...new Set(out)];
}

/** One FDC search. The key goes in the X-Api-Key header, never in the URL. Returns parsed JSON or { failure }. */
async function usdaSearch(env, body) {
  let upstream;
  try {
    upstream = await fetch(`${USDA_BASE}/foods/search`, {
      method: 'POST',
      headers: { 'X-Api-Key': env.USDA_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    return { failure: 502 };
  }
  if (upstream.status !== 200) {
    await upstream.body?.cancel().catch(() => undefined);
    // 429 stays 429; everything else (including a 403 for a bad key) is a generic 502.
    return { failure: upstream.status === 429 ? 429 : 502 };
  }
  if (!(upstream.headers.get('Content-Type') || '').includes('application/json')) return { failure: 502 };
  try {
    return { data: await upstream.json() };
  } catch {
    return { failure: 502 };
  }
}

function usdaFailure(status, origin) {
  if (status === 429) return jsonError(429, 'Rate limited, try again later', origin);
  return jsonError(502, 'Upstream error', origin);
}

/** Cache lookup that never throws. */
async function cacheMatch(cache, key) {
  try {
    const hit = await cache.match(key);
    return hit && hit.status === 200 ? hit : null;
  } catch {
    return null;
  }
}

/** The client-facing barcode miss: the same 404 JSON error as before, now cacheable for 6 hours. */
function upcMissResponse(origin, cacheState) {
  return jsonError(404, 'Not found', origin, {
    'Cache-Control': `public, max-age=${USDA_UPC_MISS_TTL}`,
    'X-Relay-Cache': cacheState,
  });
}

/**
 * /usda/search?q=<text>&page=<1-20>  and  /usda/upc/<8-14 digits>
 * Returns a Response, or null when the path is not a /usda route.
 */
async function handleUsda(url, env, ctx, origin) {
  const searchMatch = url.pathname === '/usda/search';
  const upcMatch = /^\/usda\/upc\/([^/]+)$/.exec(url.pathname);
  if (!searchMatch && !upcMatch) return jsonError(404, 'Endpoint not allowed', origin);

  // Validate first, so a bad request never needs the key or reaches USDA.
  let cacheKey;
  let ttl;
  let q = null;
  let page = 1;
  let digits = null;
  if (searchMatch) {
    q = cleanSearchText(url.searchParams.get('q'));
    if (!q) return jsonError(400, 'Invalid search text', origin);
    const rawPage = url.searchParams.get('page');
    if (rawPage !== null) {
      if (!/^\d{1,2}$/.test(rawPage) || Number(rawPage) < 1 || Number(rawPage) > USDA_MAX_PAGE) {
        return jsonError(400, 'Invalid page', origin);
      }
      page = Number(rawPage);
    }
    ttl = USDA_SEARCH_TTL;
    cacheKey = new Request(`https://couch-relay.cache/usda/search?page=${page}&q=${encodeURIComponent(q)}`, { method: 'GET' });
  } else {
    digits = upcMatch[1];
    if (!/^\d{8,14}$/.test(digits)) return jsonError(400, 'Invalid barcode', origin);
    ttl = USDA_UPC_TTL;
    cacheKey = new Request(`https://couch-relay.cache/usda/upc/${stripZeros(digits)}`, { method: 'GET' });
  }

  if (!env.USDA_API_KEY) return jsonError(503, 'Relay not configured', origin);

  const cache = caches.default;
  const cached = await cacheMatch(cache, cacheKey);
  let body;
  let cacheState = 'MISS';
  if (cached) {
    body = await cached.text();
    cacheState = 'HIT';
    if (upcMatch && isUpcMissMarker(body)) return upcMissResponse(origin, 'HIT');
  } else {
    let result;
    if (searchMatch) {
      const r = await usdaSearch(env, {
        query: q,
        dataType: USDA_DATA_TYPES,
        pageSize: USDA_PAGE_SIZE,
        pageNumber: page,
      });
      if (r.failure) return usdaFailure(r.failure, origin);
      const totalHits = Number.isInteger(r.data?.totalHits) && r.data.totalHits >= 0 ? r.data.totalHits : 0;
      result = {
        totalHits,
        page,
        pageSize: USDA_PAGE_SIZE,
        totalPages: Math.ceil(totalHits / USDA_PAGE_SIZE),
        foods: trimFoods(r.data?.foods),
      };
    } else {
      const wanted = stripZeros(digits);
      let match = null;
      for (const candidate of upcCandidates(digits)) {
        const r = await usdaSearch(env, {
          query: candidate,
          dataType: ['Branded'],
          pageSize: USDA_PAGE_SIZE,
          pageNumber: 1,
        });
        if (r.failure) return usdaFailure(r.failure, origin);
        match = trimFoods(r.data?.foods).find((f) => f.gtinUpc && stripZeros(f.gtinUpc) === wanted) ?? null;
        if (match) break;
      }
      if (!match) {
        // Remember the miss for 6 hours under the same (leading-zero-stripped) key as a hit.
        const missEntry = new Response(UPC_MISS_MARKER, {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': `public, max-age=${USDA_UPC_MISS_TTL}`,
          },
        });
        ctx.waitUntil(cache.put(cacheKey, missEntry).catch(() => undefined));
        return upcMissResponse(origin, 'MISS');
      }
      result = { food: match };
    }
    body = JSON.stringify(result);
    const toCache = new Response(body, {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': `public, max-age=${ttl}` },
    });
    ctx.waitUntil(cache.put(cacheKey, toCache).catch(() => undefined));
  }

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${ttl}`,
      'X-Relay-Cache': cacheState,
      ...corsHeaders(origin),
    },
  });
}

// ---------------------------------------------------------------------------------------------------------
// Upcoming US theatrical movies for Couch's Upcoming tab (#173). Additive: a fixed /discover/movie query
// built here, so callers send no parameters and the result is one shared cache entry per US day.
// ---------------------------------------------------------------------------------------------------------
const UPCOMING_MOVIES_TTL = 6 * HOUR;
const UPCOMING_MOVIES_MONTHS = 6;

/** Today's date in the US (Eastern), as YYYY-MM-DD, so the window turns over with US release days. */
export function usToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** Adds whole months to a YYYY-MM-DD date, clamping to the end of the target month. */
export function addMonthsIso(iso, months) {
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

/** The TMDB /discover/movie query for upcoming US theatrical releases, most popular first. */
export function upcomingMoviesQuery(today) {
  const q = new URLSearchParams({
    include_adult: 'false',
    language: 'en-US',
    'primary_release_date.gte': today,
    'primary_release_date.lte': addMonthsIso(today, UPCOMING_MOVIES_MONTHS),
    region: 'US',
    sort_by: 'popularity.desc',
    with_release_type: '3',
  });
  q.sort();
  return q.toString();
}

async function handleUpcomingMovies(env, ctx, origin) {
  if (!env.TMDB_TOKEN) return jsonError(503, 'Relay not configured', origin);
  const qs = upcomingMoviesQuery(usToday());
  const cacheKey = new Request(`https://couch-relay.cache/tmdb/upcoming-movies?${qs}`, { method: 'GET' });
  const cache = caches.default;
  const cached = await cacheMatch(cache, cacheKey);
  let body;
  let cacheState = 'MISS';
  if (cached) {
    body = await cached.text();
    cacheState = 'HIT';
  } else {
    let upstream;
    try {
      upstream = await fetch(`${TMDB_BASE}/discover/movie?${qs}`, {
        headers: { Authorization: `Bearer ${env.TMDB_TOKEN}`, Accept: 'application/json' },
      });
    } catch {
      return jsonError(502, 'Upstream unavailable', origin);
    }
    if (upstream.status !== 200) {
      await upstream.body?.cancel().catch(() => undefined);
      return upstreamError(upstream.status, origin);
    }
    body = await upstream.text();
    if (!(upstream.headers.get('Content-Type') || '').includes('application/json')) {
      return jsonError(502, 'Unexpected upstream response', origin);
    }
    ctx.waitUntil(
      cache
        .put(
          cacheKey,
          new Response(body, {
            status: 200,
            headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': `public, max-age=${UPCOMING_MOVIES_TTL}` },
          }),
        )
        .catch(() => undefined),
    );
  }
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${UPCOMING_MOVIES_TTL}`,
      'X-Relay-Cache': cacheState,
      ...corsHeaders(origin),
    },
  });
}

// ---------------------------------------------------------------------------------------------------------
// Open Library (Loft's JSON lookups, #259) and TVmaze (Couch's JSON lookups, #259). Both are free, keyless,
// public APIs, so these routes need no secret. They share the Origin check, CORS, and rate limit above.
// Only an allowlist of read paths and query parameters is passed on. Responses pass through unchanged
// (Loft and Couch parse the upstream shapes), and images are never proxied.
// ---------------------------------------------------------------------------------------------------------
const OL_BASE = 'https://openlibrary.org';
const TVMAZE_BASE = 'https://api.tvmaze.com';
// Browsers cannot set User-Agent, so the relay identifies itself, as Loft's and Couch's daily collectors do.
const RELAY_USER_AGENT = 'HorsePocket/1.0 (+https://github.com/mjolnir3286/horse_pocket)';

const LIMIT_100 = (v) => /^\d{1,3}$/.test(v) && Number(v) >= 1 && Number(v) <= 100;
// eslint-disable-next-line no-control-regex -- intentionally matches control characters
const SHORT_TEXT = (v) => v.trim().length > 0 && v.length <= 1000 && !/[\u0000-\u001f\u007f]/.test(v);
// The fields list is one of the fixed lists Loft sends; anything else is refused.
const OL_SEARCH_FIELDS_OK = (v) => v.length <= 400 && /^[a-z_,]+$/.test(v);

// [path, edge TTL, allowed query parameters with checks, required-any-of]
const OL_ROUTES = [
  {
    match: (p) => p === '/search.json',
    ttl: 1 * HOUR,
    params: {
      q: SHORT_TEXT,
      title: SHORT_TEXT,
      author: SHORT_TEXT,
      subject: SHORT_TEXT,
      isbn: (v) => /^(?:\d{9}[\dXx]|\d{13})$/.test(v),
      sort: (v) => v === 'new',
      limit: LIMIT_100,
      fields: OL_SEARCH_FIELDS_OK,
    },
    anyOf: ['q', 'title', 'author', 'subject', 'isbn'],
  },
  {
    match: (p) => p === '/search/authors.json',
    ttl: 1 * HOUR,
    params: { q: SHORT_TEXT, limit: LIMIT_100, fields: OL_SEARCH_FIELDS_OK },
    anyOf: ['q'],
  },
  {
    match: (p) => p === '/trending/weekly.json',
    ttl: 4 * HOUR,
    params: { limit: LIMIT_100 },
    anyOf: [],
  },
  {
    match: (p) => /^\/works\/OL\d{1,12}W\.json$/.test(p),
    ttl: DAY,
    params: {},
    anyOf: [],
  },
];

const TVMAZE_ID = /^\/shows\/(\d{1,9})(\/episodes|\/cast)?$/;

/**
 * Validates query parameters against rules. Unknown keys are dropped; a known key with a bad value,
 * or a repeated key, is refused. Returns the sanitized params, or null when refused.
 */
function checkParams(searchParams, rules, multi = new Set()) {
  const out = new URLSearchParams();
  for (const [key, value] of searchParams) {
    const check = rules[key];
    if (!check) continue;
    if (!check(value)) return null;
    if (out.has(key) && !multi.has(key)) return null;
    out.append(key, value);
  }
  out.sort();
  return out;
}

/**
 * Fetches JSON from an upstream and returns it unchanged, with edge caching like the other routes.
 * Errors are never cached. upstreamPath is the path plus sanitized query.
 */
async function relayJson(base, cachePrefix, upstreamPath, ttl, ctx, origin, userAgent) {
  const cacheKey = new Request(`https://couch-relay.cache/${cachePrefix}${upstreamPath}`, { method: 'GET' });
  const cache = caches.default;
  const cached = await cacheMatch(cache, cacheKey);
  let body;
  let cacheState = 'MISS';
  if (cached) {
    body = await cached.text();
    cacheState = 'HIT';
  } else {
    let upstream;
    try {
      upstream = await fetch(`${base}${upstreamPath}`, {
        headers: { Accept: 'application/json', 'User-Agent': userAgent },
        redirect: 'follow',
      });
    } catch {
      return jsonError(502, 'Upstream unavailable', origin);
    }
    if (upstream.status !== 200) {
      await upstream.body?.cancel().catch(() => undefined);
      return upstreamError(upstream.status, origin);
    }
    body = await upstream.text();
    if (!(upstream.headers.get('Content-Type') || '').includes('json')) {
      return jsonError(502, 'Unexpected upstream response', origin);
    }
    const toCache = new Response(body, {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': `public, max-age=${ttl}` },
    });
    ctx.waitUntil(cache.put(cacheKey, toCache).catch(() => undefined));
  }
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${ttl}`,
      'X-Relay-Cache': cacheState,
      ...corsHeaders(origin),
    },
  });
}

/** /openlibrary/<path>?<query> */
async function handleOpenLibrary(url, ctx, origin) {
  const path = url.pathname.slice('/openlibrary'.length);
  const route = OL_ROUTES.find((r) => r.match(path));
  if (!route) return jsonError(404, 'Endpoint not allowed', origin);
  const params = checkParams(url.searchParams, route.params);
  if (!params) return jsonError(400, 'Invalid request', origin);
  if (route.anyOf.length && !route.anyOf.some((k) => params.has(k))) {
    return jsonError(400, 'Invalid request', origin);
  }
  const qs = params.toString();
  return relayJson(OL_BASE, 'openlibrary', `${path}${qs ? `?${qs}` : ''}`, route.ttl, ctx, origin, RELAY_USER_AGENT);
}

/** /tvmaze/lookup/shows?imdb=tt... or ?thetvdb=<digits>; /tvmaze/shows/<id>[?embed[]=...]; .../episodes; .../cast */
async function handleTvmaze(url, ctx, origin) {
  const path = url.pathname.slice('/tvmaze'.length);
  let ttl;
  let params;
  if (path === '/lookup/shows') {
    ttl = DAY;
    params = checkParams(url.searchParams, {
      imdb: (v) => /^tt\d{5,10}$/.test(v),
      thetvdb: (v) => /^\d{1,9}$/.test(v),
    });
    if (!params || params.has('imdb') === params.has('thetvdb')) return jsonError(400, 'Invalid request', origin);
  } else {
    const m = TVMAZE_ID.exec(path);
    if (!m) return jsonError(404, 'Endpoint not allowed', origin);
    if (m[2] === '/episodes') ttl = 6 * HOUR;
    else if (m[2] === '/cast') ttl = DAY;
    else ttl = 6 * HOUR;
    const rules = m[2] ? {} : { 'embed[]': (v) => v === 'nextepisode' || v === 'previousepisode' };
    params = checkParams(url.searchParams, rules, new Set(['embed[]']));
    if (!params) return jsonError(400, 'Invalid request', origin);
  }
  const qs = params.toString();
  return relayJson(TVMAZE_BASE, 'tvmaze', `${path}${qs ? `?${qs}` : ''}`, ttl, ctx, origin, RELAY_USER_AGENT);
}

// Public daily lists stored in KV. The stored JSON is passed through unchanged, never parsed.
const DAILY_LISTS = new Map([
  ['/data/couch/upcoming-releases.json', 'couch-upcoming-releases.json'],
  ['/data/loft/open-library-lists.json', 'loft-open-library-lists.json'],
]);
const DAILY_LISTS_TTL = 1 * HOUR;

async function handleDailyLists(url, env, ctx, origin) {
  const key = DAILY_LISTS.get(url.pathname);
  if (!key) return jsonError(404, 'Not found', origin);
  const cacheKey = new Request(`https://couch-relay.cache/data/${key}`, { method: 'GET' });
  const cache = caches.default;
  const cached = await cacheMatch(cache, cacheKey);
  let body;
  let cacheState = 'MISS';
  if (cached) {
    body = cached.body;
    cacheState = 'HIT';
  } else {
    try {
      body = await env.HP_DATA.get(key, 'text');
    } catch {
      return jsonError(503, 'Data unavailable', origin);
    }
    if (!body) return jsonError(503, 'Data unavailable', origin);
    const toCache = new Response(body, {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': `public, max-age=${DAILY_LISTS_TTL}` },
    });
    ctx.waitUntil(cache.put(cacheKey, toCache).catch(() => undefined));
  }
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${DAILY_LISTS_TTL}`,
      'X-Relay-Cache': cacheState,
      ...corsHeaders(origin),
    },
  });
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin');
    const allowed = isAllowedOrigin(origin, env);

    if (!allowed) return jsonError(403, 'Origin not allowed');

    // One limit for every route, so a new route (such as /fdc/...) is covered without extra wiring.
    const limited = await checkRateLimit(request, env);
    if (limited) {
      // colo = the Cloudflare location, because the limit is counted per location. No IP is logged.
      console.warn({ event: 'rate_limited', limit: limited, colo: request.cf?.colo ?? 'unknown', method: request.method });
      return jsonError(429, 'Too many requests, try again shortly', origin, {
        'Retry-After': RETRY_AFTER[limited],
      });
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (request.method !== 'GET') return jsonError(405, 'Method not allowed', origin);

    const url = new URL(request.url);
    if (url.pathname.startsWith('/usda/')) return handleUsda(url, env, ctx, origin);
    if (url.pathname.startsWith('/openlibrary/')) return handleOpenLibrary(url, ctx, origin);
    if (url.pathname.startsWith('/tvmaze/')) return handleTvmaze(url, ctx, origin);
    if (url.pathname.startsWith('/data/')) return handleDailyLists(url, env, ctx, origin);
    if (!url.pathname.startsWith('/tmdb/')) return jsonError(404, 'Not found', origin);
    if (url.pathname === '/tmdb/upcoming-movies') return handleUpcomingMovies(env, ctx, origin);
    const tmdbPath = url.pathname.slice('/tmdb'.length);
    const route = ROUTES.find(([re]) => re.test(tmdbPath));
    if (!route) return jsonError(404, 'Endpoint not allowed', origin);
    const ttl = route[1];

    if (!env.TMDB_TOKEN) return jsonError(503, 'Relay not configured', origin);

    const query = sanitizeQuery(url.searchParams, tmdbPath);
    const qs = query.toString();
    const upstreamUrl = `${TMDB_BASE}${tmdbPath}${qs ? `?${qs}` : ''}`;

    // The key is the normalized path plus the sanitized query (never the token, never the Origin),
    // so equivalent requests share one entry.
    const cacheKey = new Request(`https://couch-relay.cache/tmdb${tmdbPath}?${qs}`, { method: 'GET' });
    const cache = caches.default;
    let cached;
    try {
      cached = await cache.match(cacheKey);
    } catch {
      cached = null;
    }

    let body;
    let cacheState = 'MISS';
    if (cached && cached.status === 200) {
      body = await cached.text();
      cacheState = 'HIT';
    } else {
      let upstream;
      try {
        upstream = await fetch(upstreamUrl, {
          headers: {
            Authorization: `Bearer ${env.TMDB_TOKEN}`,
            Accept: 'application/json',
          },
        });
      } catch {
        return jsonError(502, 'Upstream unavailable', origin);
      }
      if (upstream.status !== 200) {
        // Drain and drop TMDB's error body; callers get a generic JSON error. Errors are never cached.
        await upstream.body?.cancel().catch(() => undefined);
        return upstreamError(upstream.status, origin);
      }
      body = await upstream.text();
      const isJson = (upstream.headers.get('Content-Type') || '').includes('application/json');
      if (!isJson) return jsonError(502, 'Unexpected upstream response', origin);
      const toCache = new Response(body, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': `public, max-age=${ttl}`,
        },
      });
      ctx.waitUntil(cache.put(cacheKey, toCache).catch(() => undefined));
    }

    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': `public, max-age=${ttl}`,
        'X-Relay-Cache': cacheState,
        ...corsHeaders(origin),
      },
    });
  },
};
