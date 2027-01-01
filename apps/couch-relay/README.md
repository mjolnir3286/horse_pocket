# couch-relay

A tiny Cloudflare Worker (free Workers plan) that lets Couch use TMDB, and Shed use USDA FoodData
Central, without putting the TMDB token or the USDA key in the public site. It also passes Loft's Open
Library and Couch's TVmaze JSON lookups along (#259), so those services see the relay instead of each user.

```
Couch (Cloudflare Pages) ──GET /tmdb/search/multi?query=dune──▶ couch-relay (Cloudflare)
                                                             │ adds Authorization: Bearer <TMDB_TOKEN>
                                                             ▼
                                                        api.themoviedb.org/3
```

Live at `https://relay.horsepocket.com` (Workers Custom Domain, added 2026-12-09 with Kale's approval).
The old `https://couch-relay.mjolnir3286.workers.dev` address was turned off on 2026-12-16 with Kale's
approval, because Couch and Shed only use `relay.horsepocket.com`. `workers_dev = false` keeps it off on
later deploys.

| App | Origins | Paths | Secret |
| --- | --- | --- | --- |
| Couch | `https://horsepocket.com`, `https://www.horsepocket.com`, `https://mjolnir3286.github.io`, `https://couch.horsepocket.com` | `/tmdb/...` | `TMDB_TOKEN` |
| Shed | `https://horsepocket.com`, `https://www.horsepocket.com`, `https://mjolnir3286.github.io`, `https://shed.horsepocket.com` | `/usda/search`, `/usda/upc/<digits>` | `USDA_API_KEY` |
| Loft | same, plus `https://loft.horsepocket.com` | `/openlibrary/...` (#259) | none |
| Couch | same | `/tvmaze/...` (#259) | none |
| Couch | same | `/data/couch/upcoming-releases.json` | none |
| Loft | same, plus `https://loft.horsepocket.com` | `/data/loft/open-library-lists.json` | none |

The origin allowlist is one list shared by all routes today, so both rows are the same. CORS and the rate
limit are shared too. If an app ever needs its own origins, split them per route (see "Changing the relay").

## What it allows

- **Methods:** `GET` (and `OPTIONS` for CORS preflight). Everything else gets `405`.
- **Origins:** exact match only, no wildcards: `https://mjolnir3286.github.io` (kept during the
  domain move), `https://horsepocket.com`, `https://www.horsepocket.com`, and the app subdomains
  `https://couch.horsepocket.com`, `https://shed.horsepocket.com`, and `https://loft.horsepocket.com` (#228). `http://localhost:*` and
  `http://127.0.0.1:*` are allowed only when the `ALLOW_LOCAL_ORIGINS` var is `"true"`, which is off
  by default and in production (for local dev: `npx wrangler dev --var ALLOW_LOCAL_ORIGINS:true`).
  Any other origin, or no `Origin` header, gets `403`.
- **Paths:** `/usda/...` has its own section below. Couch's paths are prefixed with `/tmdb`, and everything
  else gets `404`:
  - `/search/multi`, `/search/movie`, `/search/tv`
  - `/movie/{id}`, `/tv/{id}`
  - `/movie/{id}/watch/providers`, `/tv/{id}/watch/providers`
  - `/tv/{id}/external_ids`
  - `/tv/{id}/season/{n}/watch/providers`
  - `/movie/{id}/recommendations`, `/tv/{id}/recommendations`
  - `/discover/movie`, `/discover/tv`
  - `/configuration`
  - `/upcoming-movies` (#173): no parameters. Calls TMDB `/discover/movie` for upcoming US theatrical releases
    (`region=US`, `with_release_type=3`, `sort_by=popularity.desc`, `include_adult=false`, `language=en-US`) with
    `primary_release_date` from today (US Eastern) to 6 months out. Caller parameters are ignored. Cached 6 hours.
- **Query parameters:** only `query, page, language, region, include_adult, watch_region,
  with_watch_providers, with_watch_monetization_types, sort_by, vote_count.gte, append_to_response`
  (and `append_to_response` only with `watch/providers` / `external_ids` / `credits`). Others are dropped.
- When TMDB answers with an error, the relay returns a generic `{"error": ...}` instead of TMDB's body:
  `404` stays `404`, `429` stays `429`, anything else is `502`. The success body is TMDB's JSON only.

## USDA FoodData Central routes (Shed)

Shed's food search and barcode lookup. The data is USDA FoodData Central (public domain, CC0). Credit it in
the app's About and in `NOTICE`. Live since 2026-12-09, with the `USDA_API_KEY` secret set by Kale. The relay adds `X-Api-Key: <USDA_API_KEY>` (a Worker secret) when it calls
`https://api.nal.usda.gov/fdc/v1/foods/search`. The key is never in a URL, a log, or an error body.

- `GET /usda/search?q=<text>&page=<n>`
  - `q`: required, 1 to 100 characters after trimming, no control characters. It is lowercased and spaces are
    collapsed, so equivalent searches share a cache entry.
  - `page`: optional, whole number 1 to 20, default 1. 25 foods per page.
  - Searches Branded, Foundation, SR Legacy, and Survey (FNDDS) foods. Any other parameter is ignored.
- `GET /usda/upc/<digits>`
  - `<digits>`: 8 to 14 digits. The relay searches Branded foods for it, then for the 12, 13, and 14-digit
    zero-padded forms if needed (at most 4 USDA calls), and returns the food whose `gtinUpc` matches
    exactly once leading zeros are ignored. No match is `404 {"error":"Not found"}`.
- Anything else under `/usda/` is `404`. `400` means the input failed validation (`Invalid search text`,
  `Invalid page`, `Invalid barcode`); USDA is not called. A missing secret is `503 Relay not configured`.
  A USDA error becomes `429` (USDA rate limit) or `502` (everything else), with a generic message only.

Search answers `{ totalHits, page, pageSize, totalPages, foods: [...] }`. The barcode route answers
`{ food: {...} }`. Each food:

| Field | Meaning |
| --- | --- |
| `fdcId`, `description`, `dataType` | USDA id, name, and type (`Branded`, `Foundation`, `SR Legacy`, `Survey (FNDDS)`). |
| `brandOwner`, `brandName`, `gtinUpc` | Branded foods only; `null` otherwise. |
| `servingSize`, `servingSizeUnit`, `householdServingFullText` | As USDA gives them (for example `40`, `g`, `1 cup`). Branded only; `null` otherwise. |
| `packageWeight` | Optional (#199). USDA's package size text for Branded foods, for example `12 fl oz/355 mL`. Trimmed, control characters removed, capped at 60 characters. The field is left out when USDA has none, so older clients see the same shape as before. |
| `servingGrams` | `servingSize` when the unit is grams, else `null` (milliliters and missing sizes). |
| `per100g` | Shed's `Nutrients` keys (`calories`, `fat`, `satFat`, `cholesterol`, `sodium`, `carbs`, `fiber`, `sugar`, `protein`), per 100 g, `null` when USDA has no value. kcal, mg, and g. |
| `perServing` | The same keys for one serving, worked out from `per100g` and `servingGrams`. `null` when there is no gram serving. |

Notes: USDA's search results list nutrients per 100 g (for some drinks, per 100 ml), so `perServing` is
worked out here and can differ slightly from the printed label. Foundation, SR Legacy, and Survey foods have
no serving size in search results, so the app uses `per100g` and a 100 g amount.

Cache: search 1 hour, barcode hits 24 hours (the same `X-Relay-Cache` and `Cache-Control` behavior as
`/tmdb`). The barcode key ignores leading zeros. Since #199, a barcode **not-found** is also cached, for
6 hours, under the same key. The stored entry is a 200 with a marker body (`{"relayCache":"usda-upc-miss"}`),
because the Workers Cache API only guarantees storage for 200s. Clients still get the same
`404 {"error":"Not found"}` as before, now with `Cache-Control: public, max-age=21600` and `X-Relay-Cache`
`MISS` or `HIT`. Shed treats any 404 from this route as "no match", so nothing changes for it. Other 404s
(unknown paths), validation errors, USDA errors (5xx, timeouts) and 429s are never cached. A repeat scan of a
code USDA lacks therefore makes no USDA call for 6 hours per Cloudflare location.

USDA allows 1,000 requests per hour per key. Caching and the shared per-client rate limit keep normal use
far below that. A barcode miss can use up to 4 of them.

## Daily lists

The relay serves Couch's upcoming TV releases (TVmaze) and Loft's book lists (Open Library) from the Workers
KV namespace bound as `HP_DATA`. These are public lists, not user data. The relay only reads KV.

| Route | KV key | Content |
| --- | --- | --- |
| `GET /data/couch/upcoming-releases.json` | `couch-upcoming-releases.json` | Couch's `upcoming-releases.json` |
| `GET /data/loft/open-library-lists.json` | `loft-open-library-lists.json` | Loft's `open-library-lists.json` |

Both routes pass the stored JSON through unchanged and use the same Origin check, CORS, methods and rate limit
as the other routes. Successful responses are cached at the edge and in the browser for 1 hour
(`Cache-Control: public, max-age=3600`). If a key is missing or empty, or KV can't be read, the answer is
`503 {"error":"Data unavailable"}`, which is not cached.

### Create the KV namespace

Create one namespace, with Kale's approval, before the first deploy that includes these routes:

- In the Cloudflare dashboard, open **Workers KV**, select **Create instance**, name it `couch-relay-HP_DATA`,
  and copy its ID.
- Or, in `apps/couch-relay`, run `npx wrangler kv namespace create HP_DATA`.

In `apps/couch-relay/wrangler.toml`, replace `REPLACE_WITH_HP_DATA_KV_NAMESPACE_ID` under `[[kv_namespaces]]`
(`binding = "HP_DATA"`) with that ID, and commit the change through a pull request. No preview namespace is
needed; `wrangler dev` uses local storage.

### Fill KV the first time

Upload the current files with a Cloudflare API token that has **Workers KV Storage Edit**, from the repository
root:

```bash
for app in couch loft; do
  if [ "$app" = couch ]; then
    key=couch-upcoming-releases.json
    file=apps/couch/public/data/upcoming-releases.json
  else
    key=loft-open-library-lists.json
    file=apps/loft/public/data/open-library-lists.json
  fi
  curl --fail-with-body -X PUT \
    "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/storage/kv/namespaces/$HP_DATA_NAMESPACE_ID/values/$key" \
    -H "Authorization: Bearer $CLOUDFLARE_KV_TOKEN" \
    -H 'Content-Type: application/octet-stream' \
    --data-binary "@$file"
done
```

Check both routes with an allowed `Origin` header (a request without one gets 403), for example:

```bash
curl -i -H 'Origin: https://couch.horsepocket.com' https://relay.horsepocket.com/data/couch/upcoming-releases.json
curl -i -H 'Origin: https://loft.horsepocket.com' https://relay.horsepocket.com/data/loft/open-library-lists.json
```

## Edge cache

Every allowed route is stored in the Workers Cache API (`caches.default`). It is free, and it is per data
center, so each Cloudflare location asks TMDB once per window, not once overall. TMDB's terms allow this
caching, and the windows are well inside their six-month limit on stored data. Nothing is written to a public
file.

| Route | Edge cache | Why |
| --- | --- | --- |
| `/discover/{movie\|tv}`, `/trending/{all\|movie\|tv}/week` | 4 hours | Same for every visitor; these are Couch's Discover and Platforms rows. |
| `/upcoming-movies` | 6 hours | Same for every visitor; Couch's Upcoming tab. One entry per US day. |
| `/search/{multi\|movie\|tv}` | 1 hour | Search results change more often than a title page. |
| Title details, recommendations, external ids, `/configuration` | 24 hours | Change slowly. |
| Watch providers and season providers | 24 hours | A title usually stays on a service for months, and TMDB's JustWatch data is refreshed about once a day. |
| `/data/couch/upcoming-releases.json`, `/data/loft/open-library-lists.json` | 1 hour | Public lists refreshed once a day; served from KV. |

- **Key:** the normalized TMDB path plus the sanitized query. Never the token or the Origin. Query order does
  not matter.
- **Never cached:** errors or non-JSON answers.
- **Order:** Origin check, then rate limit, then cache lookup, so a limited client never reads the cache.
- **`X-Relay-Cache`:** `HIT` or `MISS` (fetched from TMDB and stored). It is exposed to browsers through CORS
  and says nothing sensitive.
- **`Cache-Control`:** `public`, with a max-age that matches the edge TTL. Couch also keeps its own 24-hour
  local cache.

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

## Secrets

Both are encrypted Worker secrets, never in this repo. A route whose secret is missing answers
`503 {"error":"Relay not configured"}`. To set or rotate either one in the dashboard: **Workers & Pages →
couch-relay → Settings → Variables and Secrets → Add → Type: Secret, Name: `<NAME>`, Value: (paste) → Deploy**.
Or from a terminal, in `apps/couch-relay`: `npx wrangler secret put <NAME>` (paste when prompted).

### TMDB_TOKEN

The TMDB **API Read Access Token** (v4, the long one), from https://www.themoviedb.org/settings/api.
Couch's `/tmdb/...` routes use it.

### USDA_API_KEY

A free api.data.gov key for USDA FoodData Central, from https://api.data.gov/signup/. Shed's `/usda/...`
routes use it. Tests use a made-up value and never call USDA.

## Deploy

`.github/workflows/deploy-relay.yml` runs when a push to `main` changes `apps/couch-relay/` or the workflow
itself. It runs the relay's tests, then runs `wrangler deploy` from `apps/couch-relay` in the `cloudflare-pages`
environment. That environment waits for Kale's approval, and its `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID` secrets are given only to the deploy step. The token needs permission to deploy Workers
as well as Pages. Set `HP_DATA`'s namespace ID in `wrangler.toml` before deploying.

Free plan only: 100,000 requests/day. When the limit is reached, requests fail until the next day; nothing
is billed unless the account is upgraded on purpose.

## Changing the relay

Several apps may use this relay, so a change must not break any live one.

- **Additive by default.** Existing apps keep working. If a breaking change is needed, flag it to Kale.
- **Keep each app's allowed origins and paths separate.** Add a new app's entries without widening another's.
- **Say in the PR** whether a deploy is needed, and which apps use the changed behavior.
- **Deploy order.** The relay deploys after the batch reaches `main`, when Kale approves the Deploy relay workflow. A relay change that an app depends on must be live before the batch that publishes that app change.
- **Free plan only.** The 100,000 requests/day cap is shared by every app.
- **Every route shares the rate limit** (see "Rate limit"). A new route needs no extra wiring, but check that its normal use stays under the limits, or give it a `weight`.
