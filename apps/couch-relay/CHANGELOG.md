# Changelog

All notable changes to the Couch relay are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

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
  (`Access-Control-Expose-Headers`). Its value is `HIT`, `MISS`, or `BYPASS`.

### Changed

- Edge caching (#93) is limited to shared, non-personal list endpoints:
  `/discover/{movie|tv}` and `/trending/{all|movie|tv}/week`, kept for 4 hours
  in the Workers Cache API (free, per data center). Search, title details,
  watch providers (JustWatch data), external ids, season providers,
  recommendations, and configuration are no longer stored in the relay's cache
  and always go to TMDB. Before this, the relay cached every allowed route.
- Cache keys are the normalized TMDB path plus the sanitized query, never the
  token or Origin. Errors and non-JSON answers are never cached.
- Responses for routes that are not edge cached say `Cache-Control: private`.
