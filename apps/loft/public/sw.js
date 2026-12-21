/*
 * Loft's service worker (from the app template). PREFIX must match APP_ID in src/config/site.ts.
 *   - app shell precached; HTML network-first with a cached fallback (works offline)
 *   - hashed /assets/ files cache-first
 *   - the daily lists file is stale-while-revalidate in its own cache, so a new collect
 *     is not stuck behind the shell cache
 * Bump the shell and asset suffixes when those shipped files change.
 * The lists JSON changes every collect; it has its own cache and does not need a shell bump.
 * Only this app's caches (prefix `<PREFIX>-`) are ever deleted.
 */
const PREFIX = 'loft';
const SHELL_CACHE = `${PREFIX}-shell-v30`;
const ASSET_CACHE = `${PREFIX}-assets-v2`;
const LISTS_CACHE = `${PREFIX}-lists-v1`;
const ASSET_MAX = 60;
const LISTS_MAX = 2;
/** Serve a cached lists file for up to six hours, then refresh it in the background. */
const LISTS_FRESH_SECONDS = 6 * 60 * 60;
const BASE = self.registration.scope;

const SHELL_ASSETS = [
  BASE,
  `${BASE}index.html`,
  `${BASE}manifest.webmanifest`,
  `${BASE}favicon.svg`,