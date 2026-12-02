# couch-relay

A tiny Cloudflare Worker (free Workers plan) that lets Couch use TMDB without
putting the TMDB token in the public site.

```
Couch (GitHub Pages) ──GET /tmdb/search/multi?query=dune──▶ couch-relay (Cloudflare)
                                                             │ adds Authorization: Bearer <TMDB_TOKEN>
                                                             ▼
                                                        api.themoviedb.org/3
```

Live at `https://couch-relay.mjolnir3286.workers.dev`.

## What it allows

- **Methods:** `GET` (and `OPTIONS` for CORS preflight). Everything else gets `405`.
- **Origins:** `https://mjolnir3286.github.io` only. `http://localhost:*` and `http://127.0.0.1:*` are
  allowed only when the `ALLOW_LOCAL_ORIGINS` var is `"true"`, which is off by default and in production
  (for local dev: `npx wrangler dev --var ALLOW_LOCAL_ORIGINS:true`). Any other origin, or no `Origin`
  header, gets `403`.
- **Paths** (prefixed with `/tmdb`), everything else gets `404`:
  - `/search/multi`, `/search/movie`, `/search/tv`
  - `/movie/{id}`, `/tv/{id}`
  - `/movie/{id}/watch/providers`, `/tv/{id}/watch/providers`
  - `/tv/{id}/external_ids`
  - `/tv/{id}/season/{n}/watch/providers`
  - `/movie/{id}/recommendations`, `/tv/{id}/recommendations`
  - `/discover/movie`, `/discover/tv`
  - `/configuration`
- **Query parameters:** only `query, page, language, region, include_adult, watch_region,
  with_watch_providers, with_watch_monetization_types, sort_by, vote_count.gte, append_to_response`
  (and `append_to_response` only with `watch/providers` / `external_ids`). Others are dropped.
- When TMDB answers with an error, the relay returns a generic `{"error": ...}` instead of TMDB's body:
  `404` stays `404`, `429` stays `429`, anything else is `502`. The success body is TMDB's JSON only.

## Edge cache

Only the shared, non-personal lists behind Couch's Discover and Platforms rows are stored in the relay, and
only for 4 hours, using the Workers Cache API (`caches.default`). It is free, and it is per data center, so each
Cloudflare location asks TMDB once per window, not once overall.

| Route | Edge cache | Why |
| --- | --- | --- |
| `/discover/{movie\|tv}`, `/trending/{all\|movie\|tv}/week` | 4 hours | Same for every visitor, changes slowly. |
| Search, title details, watch providers, season providers, external ids, recommendations, configuration | Never | Per-title or per-query. Watch provider data comes from JustWatch and stays live. |

- **Key:** the normalized TMDB path plus the sanitized query. Never the token or the Origin. Query order does
  not matter.
- **Never cached:** errors, non-JSON answers, or anything from a route not listed as cached.
- **Order:** Origin check, then rate limit, then cache lookup, so a limited client never reads the cache.
- **`X-Relay-Cache`:** `HIT`, `MISS` (fetched from TMDB and stored), or `BYPASS` (route is not cached). It is
  exposed to browsers through CORS and says nothing sensitive.
- **Browser `Cache-Control`:** `public` for cached routes and `private` for the rest, with the same max-age
  as before (30 minutes for search, 24 hours for the others). Couch also keeps its own 24-hour local cache.
- **TMDB terms:** this keeps TMDB data inside Cloudflare's cache for hours, not in a public file, and well
  inside TMDB's six-month limit on stored data.

The `Origin` check stops other websites from using the relay from visitors' browsers. A script outside a
browser can fake an `Origin` header, so this is a fence, not a lock: the worst case is someone using up the
free daily request quota or TMDB rate-limiting the token. It can never cost money on the free plan.

## Rate limit

Every request that passes the `Origin` check is counted per client before any routing, so one limit covers
every route, including ones added later (such as `/fdc/...`). It uses two Workers Rate Limiting bindings
(`RATE_BURST`, `RATE_SUSTAINED`), set in `wrangler.toml`. They are part of the Workers runtime and have no
separate charge on the free plan.

| Limit | Allowance per client | Why |
| --- | --- | --- |
| `RATE_BURST` | 60 requests per 10 seconds | Couch's heaviest normal moment is a first Discover load scrolled through every service row, about 60 requests over far more than 10 seconds. |
| `RATE_SUSTAINED` | 150 requests per 60 seconds | A busy minute of Couch is well under 100. |

- **Who is a client:** the `CF-Connecting-IP` address that Cloudflare sets and a caller cannot override. IPv6
  callers share a bucket per /64. Requests with no address share one bucket.
- **When a limit is hit:** `429` with `{"error":"Too many requests, try again shortly"}` and a `Retry-After`
  header (10 or 60 seconds). The response has the usual CORS headers, so Couch can read the status. The
  request never reaches TMDB.
- **Approximate by design:** counts are kept per Cloudflare location and can lag, so a burst may slip a few
  requests past the number. This is a fence against runaway scripts, not exact accounting.
- **What it does not do:** a request that gets a `429` still runs the Worker, so it still counts toward the
  100,000 requests/day free-plan cap. The limit protects upstream quotas (TMDB now, the food database key
  later) and the Worker's work. It cannot stop someone spending the daily cap. Only a rule in front of the
  Worker could, and that needs a domain on the account.
- **Fails open:** if a binding is missing (an older deploy, tests, local dev) or the limiter errors, the request
  goes on, so Couch is never taken down by the limiter. A limiter error is logged (see "Logs").
- **New routes:** they are covered automatically. A costlier route can pass a larger `weight` to
  `checkRateLimit` so each call uses more of the same allowance. Raising a limit means editing
  `wrangler.toml`, which needs a relay deploy.
- **Tune with care:** `period` must be 10 or 60, and each binding's `namespace_id` must be unique in the
  Cloudflare account.

## Logs

Workers Logs is on (`[observability]` in `wrangler.toml`, sampling rate 1, invocation logs off). It is free:
Cloudflare Observability allows 0.5 GB/day of log data on the free plan and stops ingesting past that, with
7 days of history. Nothing is billed unless the account is upgraded on purpose.

- `rate_limited` (`console.warn`): a request was blocked. Fields: `limit` (`RATE_BURST` or `RATE_SUSTAINED`),
  `colo` (the Cloudflare location, since limits are counted per location), `method`.
- `rate_limit_error` (`console.error`): a limiter binding threw, so the request was let through. Fields:
  `binding` and a short `message`.
- No IP address, rate-limit key, or token is ever logged.
- Read them in the dashboard: **Workers & Pages → couch-relay → Observability**. If the limiter looks like it
  never trips, check there for `rate_limit_error` first. No `rate_limit_error` and no `rate_limited` events
  during a burst means the limiter is working but loose (counts are approximate and per location).
- The deploy needs the same `observability` block in the API upload metadata that `wrangler.toml` has.

## Tests


```bash
cd apps/couch-relay
npm test   # Node's built-in test runner, no dependencies
```

## Secret

`TMDB_TOKEN` = the TMDB **API Read Access Token** (v4, the long one) from
https://www.themoviedb.org/settings/api. It's stored as an encrypted Worker secret, never in this repo.

Set or rotate it in the dashboard: **Workers & Pages → couch-relay → Settings → Variables and Secrets →
Add → Type: Secret, Name: `TMDB_TOKEN`, Value: (paste) → Deploy**. Or from a terminal:

```bash
cd apps/couch-relay
npx wrangler secret put TMDB_TOKEN   # paste when prompted
```

If the secret is missing the relay answers `503 {"error":"Relay not configured"}`.

## Deploy

```bash
cd apps/couch-relay
npx wrangler deploy
```

Free plan only: 100,000 requests/day. When the limit is reached, requests fail until the next day; nothing
is billed unless the account is upgraded on purpose.

## Changing the relay

Several apps may use this relay, so a change must not break any live one.

- **Additive by default.** Existing apps keep working. If a breaking change is needed, flag it to Kale.
- **Keep each app's allowed origins and paths separate.** Add a new app's entries without widening another's.
- **Say in the PR** whether a deploy is needed, and which apps use the changed behavior.
- **Deploy order.** At publish time the auditor opens a "Deploy relay" issue for Grok Bot. Grok Bot deploys after Kale approves, before the batch publishes.
- **Free plan only.** The 100,000 requests/day cap is shared by every app.
- **Every route shares the rate limit** (see "Rate limit"). A new route needs no extra wiring, but check that its normal use stays under the limits, or give it a `weight`.
