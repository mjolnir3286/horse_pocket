/**
 * Open Library requests from the browser: one at a time, at most about one per second, cached, and
 * abortable. Browsers don't let a page set User-Agent, so requests carry only Accept. No credentials
 * or cookies are sent.
 */
import { CACHE_KEY } from './books.ts';
import { cacheGet, cacheSet, type CacheStore } from './cache.ts';

export const MIN_GAP_MS = 1000;
/** Tests only: shortens the pause between requests. */
let minGapMs = MIN_GAP_MS;
export function setMinGapForTests(ms: number): void {
  minGapMs = ms;
}

export const TTL = {
  search: 30 * 60 * 1000,
  trending: 60 * 60 * 1000,
  upcoming: 6 * 60 * 60 * 1000,
  work: 24 * 60 * 60 * 1000,
  readNext: 24 * 60 * 60 * 1000,
  /** ISBN lookups from the add card. Catalog records for an ISBN rarely change. */
  isbn: 7 * 24 * 60 * 60 * 1000,
} as const;

function store(): CacheStore | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

let chain: Promise<unknown> = Promise.resolve();
let lastStart = 0;

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });

export class OpenLibraryError extends Error {}

/**
 * Waits its turn in the queue, then fetches JSON. An aborted request gives up its turn.
 * Pacing is per tab: every open Loft tab keeps its own queue.
 */
function pacedFetch(url: string, signal?: AbortSignal): Promise<unknown> {
  const run = async () => {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const wait = lastStart + minGapMs - Date.now();
    if (wait > 0) await sleep(wait, signal);
    lastStart = Date.now();
    const res = await fetch(url, { signal, credentials: 'omit', headers: { Accept: 'application/json' } });
    if (!res.ok) throw new OpenLibraryError(res.status === 429 ? 'Open Library is busy. Try again in a minute.' : 'Open Library didn’t answer. Try again later.');
    return (await res.json()) as unknown;
  };
  const p = chain.then(run, run);
  chain = p.catch(() => undefined);
  return p;
}

interface Shared {
  promise: Promise<unknown>;
  ctrl: AbortController;
  /** Callers still waiting on this request. */
  waiters: number;
}

const inflight = new Map<string, Shared>();

const abortError = () => new DOMException('Aborted', 'AbortError');

/**
 * Cached GET. `parse` turns the raw JSON into what is cached and returned, so the cache never holds
 * more than Loft uses.
 *
 * Callers asking for the same URL share one request. That request runs on its own AbortController and
 * is aborted only when every caller waiting on it has aborted. A caller rejects with an AbortError only
 * when its own signal aborts; the others still get the data.
 */
export function getJson<T>(url: string, ttlMs: number, parse: (json: unknown) => T, signal?: AbortSignal, force = false): Promise<T> {
  if (signal?.aborted) return Promise.reject(abortError());
  // `force` (manual alert Refresh, #331) skips the cached value and asks Open Library; the answer is cached as usual.
  const hit = force ? undefined : cacheGet<T>(store(), CACHE_KEY, url);
  if (hit !== undefined) return Promise.resolve(hit);

  let shared = inflight.get(url);
  if (!shared) {
    const ctrl = new AbortController();
    const created: Shared = {
      ctrl,
      waiters: 0,
      promise: pacedFetch(url, ctrl.signal)
        .then((json) => {
          const value = parse(json);
          cacheSet(store(), CACHE_KEY, url, value, ttlMs);
          return value;
        })
        .finally(() => {
          if (inflight.get(url) === created) inflight.delete(url);
        }),
    };
    created.promise.catch(() => undefined); // each caller handles its own result
    inflight.set(url, created);
    shared = created;
  }
  const request = shared;
  request.waiters++;

  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const finish = () => {
      settled = true;
      signal?.removeEventListener('abort', onAbort);
    };
    const onAbort = () => {
      if (settled) return;
      finish();
      request.waiters--;
      if (request.waiters === 0) {
        // Nobody is waiting any more. Stop the request, and don't let a new caller join it.
        if (inflight.get(url) === request) inflight.delete(url);
        request.ctrl.abort();
      }
      reject(abortError());
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    request.promise.then(
      (value) => {
        if (settled) return;
        finish();
        resolve(value as T);
      },
      (error: unknown) => {
        if (settled) return;
        finish();
        reject(error);
      }
    );
  });
}

/** The cached value for a URL if it is cached and unexpired, else undefined. Never touches the network. */
export function getCachedJson<T>(url: string): T | undefined {
  return cacheGet<T>(store(), CACHE_KEY, url);
}

export function isAbort(e: unknown): boolean {
  return e instanceof DOMException && e.name === 'AbortError';
}

export function errorMessage(e: unknown): string {
  if (e instanceof OpenLibraryError) return e.message;
  return typeof navigator !== 'undefined' && navigator.onLine === false
    ? 'You’re offline. Saved books still work.'
    : 'Couldn’t reach Open Library. Try again later.';
}
