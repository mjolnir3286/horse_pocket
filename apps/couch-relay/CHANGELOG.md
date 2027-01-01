# Changelog

All notable changes to the Couch relay are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- Added ESLint (`npm run lint`, after `npm ci`) as a development dependency. Removed an unused initial value from the cache lookup; behavior is unchanged.
- The relay deploys through `.github/workflows/deploy-relay.yml` when a change reaches `main`, after its tests pass and Kale approves the `cloudflare-pages` environment.
- The Origin allowlist also accepts `https://couch.horsepocket.com`, `https://shed.horsepocket.com`, and `https://loft.horsepocket.com` for the subdomain move (#228). Additive: existing origins are unchanged. Needs a deploy, with Kale's approval, before Couch, Shed, or Loft run on their subdomains.

### Added

- `GET /data/couch/upcoming-releases.json` and `GET /data/loft/open-library-lists.json`: public daily lists served unchanged from the `HP_DATA` KV namespace (#228). Cached 1 hour at the edge; a missing or empty value returns an uncached 503. Needs the KV namespace ID in `wrangler.toml` and a deploy.
- `GET /tmdb/upcoming-movies` for Couch's Upcoming tab (#173). Additive: existing routes are unchanged. Takes no parameters and asks TMDB `/discover/movie` for US theatrical releases (`region=US`, `with_release_type=3`, `sort_by=popularity.desc`) from today to 6 months out. Cached 6 hours; errors are never cached. Same Origin allowlist, CORS, and rate limit as the other routes. Needs a deploy, with Kale's approval, before Couch can show movies.
- Open Library routes for Loft and TVmaze routes for Couch (#259). Keyless: no new secret. Additive: `/tmdb/...` and `/usda/...` are unchanged. Needs a deploy before the Loft and Couch changes that use them are published.
  - `GET /openlibrary/search.json` (`q`, `title`, `author`, `subject` or `isbn`, plus `sort=new`, `limit` 1-100, `fields`), `/openlibrary/search/authors.json` (`q`, `limit`, `fields`), `/openlibrary/trending/weekly.json` (`limit`), and `/openlibrary/works/OL<digits>W.json`. Search and author search cached 1 hour, trending 4 hours, works 24 hours.
  - `GET /tvmaze/lookup/shows?imdb=tt<digits>` or `?thetvdb=<digits>`, `/tvmaze/shows/<id>` (optional `embed[]=nextepisode` and `embed[]=previousepisode`), `/tvmaze/shows/<id>/episodes`, and `/tvmaze/shows/<id>/cast`. Lookup and cast cached 24 hours, show and episodes 6 hours.
  - Responses pass through unchanged. Unknown parameters are dropped; a bad value is refused with 400. Upstream errors become the same generic 404, 429 or 502 as other routes. Errors are never cached. Requests to Open Library and TVmaze carry `User-Agent: HorsePocket/1.0 (+https://github.com/mjolnir3286/horse_pocket)`. Same Origin allowlist, CORS, and rate limit as the other routes. Images are not proxied.

### Changed

- `append_to_response` also accepts `credits` (#50, Couch Top cast). Additive: same routes, origins and rate limits; other append values are still dropped.
- The old `https://couch-relay.mjolnir3286.workers.dev` address is turned off (2026-12-16, approved by Kale),
  so the relay answers only at `https://relay.horsepocket.com`. `workers_dev = false` in `wrangler.toml`
  keeps it off on later deploys. No code or route changed.

### Added

- Optional `packageWeight` (USDA's package size text, trimmed, capped at 60 characters, left out when
  missing) in the trimmed food shape for `/usda/search` and `/usda/upc` (#199). Additive: older clients
  ignore it. Shed showing "Package" is a follow-up.

- USDA FoodData Central routes for Shed's food search and barcode lookup (#40). Needs the
  new `USDA_API_KEY` Worker secret (set by Kale in the Cloudflare dashboard, never in the repo). Additive: `/tmdb/...` is unchanged.
  - `GET /usda/search?q=<text>&page=<1-20>`: Branded, Foundation, SR Legacy and Survey (FNDDS) foods, 25 per
    page, cached 1 hour.
  - `GET /usda/upc/<8-14 digits>`: the Branded food whose `gtinUpc` matches exactly (any zero-padding), or a
    404 JSON error. Cached 24 hours.
  - Both return a trimmed JSON shape: ids, names, serving size, and the nine nutrients Shed stores (per 100 g,
    and per serving when the serving is in grams). The key goes to USDA in the `X-Api-Key` header. Upstream
    errors become a generic 429 or 502. Same Origin allowlist, CORS, and rate limit as `/tmdb`.
  - Deployed on 2026-12-09 as Worker version `97169f7e-15af-4e63-97d6-9b06e51b7f89`. The earlier version,
    `e3922e30-7d31-4ee6-a659-f7a44e74a836`, is kept for rollback. Adding the `USDA_API_KEY` secret made a
    newer deployment (`5d93c044-2a71-4a4c-9312-6738bbebea1c`) with the same code. Live checks on 2026-12-09:
    search and barcode return 200 with the documented shape, and energy and total sugars match USDA's raw
    nutrient data. A disallowed Origin gets 403.

### Changed

- `relay.horsepocket.com` is now a Workers Custom Domain on couch-relay (added 2026-12-09 with Kale's approval).
  It created one proxied DNS record; no other DNS records changed. The workers.dev address stays on, and the
  Origin allowlist, routes and rate limit are unchanged. Checks: `/tmdb` on the new address is 200 with
  Origin horsepocket.com and 403 with a disallowed Origin, and 200 on workers.dev.
- Allowed origins now include `https://horsepocket.com` and `https://www.horsepocket.com`, kept as
  an exact-match set alongside `https://mjolnir3286.github.io` during the move to the custom domain.
  Needs a relay deploy. Nothing in the apps changes.
- A `/usda/upc` not-found result is cached at the edge for 6 hours, under the same leading-zero-stripped
  key as a hit (#199). It is stored as a 200 with a marker body and answered to clients as the same
  `404 {"error":"Not found"}`, now with `Cache-Control: public, max-age=21600`. USDA errors, timeouts,
  429s and other 404s stay uncached. The Origin allowlist, routes and rate limits are unchanged, and
  `/tmdb` is untouched. Needs a relay deploy by Grok Bot after merge, with Kale's OK.

## [0.1.0] - 2026-12-02

First versioned release. It covers the per-client rate limit (#81, merged in
#92) and the changes below (#93). Needs a relay deploy by Grok Bot after merge.
Nothing in the apps changes, so nothing needs publishing for it.

### Added

- Rate-limit diagnostics (#81). A limiter that throws is now logged with
  `console.error` (binding name and a short message), and every blocked request
  is logged with `console.warn` (which limit, and the Cloudflare location). No
  IP address, key, or token is ever logged.
- Workers Logs turned on in `wrangler.toml` (`[observability]`, sampling rate 1,
  invocation logs off). Free: Cloudflare Observability allows 0.5 GB/day on the
  free plan and stops ingesting past it. Nothing is billed.
- `X-Relay-Cache` is now exposed to browsers through CORS
  (`Access-Control-Expose-Headers`). Its value is `HIT` or `MISS`.

### Changed

- Edge caching (#93) now covers every allowed route, with shorter, stated
  windows: Discover and trending for 4 hours, search for 1 hour, and title
  details, recommendations, external ids, watch providers (including season
  providers), and configuration for 24 hours. The Workers Cache API is free
  and per data center. Cache-Control max-age matches the edge TTL. Search was
  previously cached for 30 minutes; the rest were already cached for 24 hours.
- Cache keys are the normalized TMDB path plus the sanitized query, never the
  token or Origin. Errors and non-JSON answers are never cached.
