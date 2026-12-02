/**
 * Couch TMDB relay (Cloudflare Worker, free plan).
 *
 * Couch (a static site on GitHub Pages) calls this Worker instead of TMDB,
 * so the TMDB read access token never ships to browsers.
 *
 * - GET only, a short allowlist of TMDB v3 read endpoints, under /tmdb/...
 * - Query parameters are allowlisted too; anything else is dropped.
 * - CORS only for https://mjolnir3286.github.io. http://localhost:* / 127.0.0.1:* are allowed
 *   only when the ALLOW_LOCAL_ORIGINS var is "true" (local dev; off by default and in production).
 *   Requests without an allowed Origin are refused with 403.
 * - Adds `Authorization: Bearer <TMDB_TOKEN>` (Worker secret) server-side.
 * - Edge cache (Workers Cache API, free, per data center): ONLY the shared, non-personal list endpoints that
 *   Couch's Discover and Platforms rows use (/discover/{movie|tv} and /trending/.../week) are kept for 4 hours,
 *   so only the first request in a window reaches TMDB. Search, title details, watch providers, external ids,
 *   recommendations and configuration are never stored in the relay's cache. Errors are never cached.
 *   Browsers may still reuse a response for the max-age below ("private" for everything that is not edge cached).
 * - Discover and trending have their own strict parameter rules (see ROUTE_PARAMS).
 * - Per-client rate limit (Workers Rate Limiting bindings RATE_BURST and RATE_SUSTAINED, free plan),
 *   checked once for every request that passes the Origin check, before routing and before the cache lookup.
 *   Too many requests get a generic 429. A limiter error and every blocked request are logged (no IPs, no token). Weight lets a later, costlier route (for example /fdc/...) use up more of the same allowance.
 * - Returns only TMDB's JSON body for 200s. Other upstream statuses become a generic JSON error
 *   (404 stays 404, 429 stays 429, everything else is 502) so TMDB error details never pass through.
 */

const TMDB_BASE = 'https://api.themoviedb.org/3';
const PROD_ORIGIN = 'https://mjolnir3286.github.io';
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;

// [path regex, browser max-age seconds, edge cache?]
// Only shared, non-personal list endpoints are edge cached. Search, title details, watch providers (JustWatch
// data that must stay live), external ids, recommendations and configuration are passed straight through.
const ROUTES = [
  [/^\/search\/(multi|movie|tv)$/, 1800, false],
  [/^\/(movie|tv)\/\d{1,9}$/, 86400, false],
  [/^\/(movie|tv)\/\d{1,9}\/watch\/providers$/, 86400, false],
  [/^\/tv\/\d{1,9}\/external_ids$/, 86400, false],
  [/^\/tv\/\d{1,9}\/season\/\d{1,3}\/watch\/providers$/, 86400, false],
  [/^\/(movie|tv)\/\d{1,9}\/recommendations$/, 86400, false],
  [/^\/discover\/(movie|tv)$/, 86400, true],
  [/^\/trending\/(all|movie|tv)\/week$/, 86400, true],
  [/^\/configuration$/, 86400, false],
];

// How long the relay keeps a Discover or trending answer. The Cache API is per data center and free.
// (Not exported: a Worker module may only export handlers, classes and functions.)
const EDGE_TTL_SECONDS = 4 * 60 * 60;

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
const ALLOWED_APPEND = new Set(['watch/providers', 'external_ids']);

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
  if (origin === PROD_ORIGIN) return true;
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
    // Lets Couch (and a person debugging) read HIT, MISS or BYPASS. It says nothing sensitive.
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
    if (!url.pathname.startsWith('/tmdb/')) return jsonError(404, 'Not found', origin);
    const tmdbPath = url.pathname.slice('/tmdb'.length);
    const route = ROUTES.find(([re]) => re.test(tmdbPath));
    if (!route) return jsonError(404, 'Endpoint not allowed', origin);
    const ttl = route[1];
    const edge = route[2] === true;

    if (!env.TMDB_TOKEN) return jsonError(503, 'Relay not configured', origin);

    const query = sanitizeQuery(url.searchParams, tmdbPath);
    const qs = query.toString();
    const upstreamUrl = `${TMDB_BASE}${tmdbPath}${qs ? `?${qs}` : ''}`;

    // Only edge-cacheable routes touch the cache. The key is the normalized path plus the sanitized query
    // (never the token, never the Origin), so equivalent requests share one entry.
    const cacheKey = edge ? new Request(`https://couch-relay.cache/tmdb${tmdbPath}?${qs}`, { method: 'GET' }) : null;
    const cache = edge ? caches.default : null;
    let cached = null;
    if (cache) {
      try {
        cached = await cache.match(cacheKey);
      } catch {
        cached = null;
      }
    }

    let body;
    let cacheState = edge ? 'MISS' : 'BYPASS';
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
      if (cache) {
        const toCache = new Response(body, {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': `public, max-age=${EDGE_TTL_SECONDS}`,
          },
        });
        ctx.waitUntil(cache.put(cacheKey, toCache).catch(() => undefined));
      }
    }

    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        // "private" keeps anything that is not edge cached out of shared caches.
        'Cache-Control': `${edge ? 'public' : 'private'}, max-age=${ttl}`,
        'X-Relay-Cache': cacheState,
        ...corsHeaders(origin),
      },
    });
  },
};
