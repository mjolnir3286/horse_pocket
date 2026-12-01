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
- Successful answers are cached briefly with the Workers Cache API (30 minutes for search, 24 hours for details, providers, seasons, recommendations, discover, and external ids). The response body is TMDB's JSON only. When TMDB answers with an error, the relay returns a generic
  `{"error": ...}` instead of TMDB's body: `404` stays `404`, `429` stays `429`, anything else is `502`.

The `Origin` check stops other websites from using the relay from visitors' browsers. A script outside a
browser can fake an `Origin` header, so this is a fence, not a lock: the worst case is someone using up the
free daily request quota or TMDB rate-limiting the token. It can never cost money on the free plan.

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
