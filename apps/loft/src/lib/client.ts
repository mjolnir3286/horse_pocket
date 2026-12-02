/**
 * Open Library requests from the browser: one at a time, at most about one per second, cached, and
 * abortable. Browsers don't let a page set User-Agent, so requests carry only Accept. No credentials
 * or cookies are sent.
 */
import { CACHE_KEY } from './books.ts';
import { cacheGet, cacheSet, type CacheStore } from './cache.ts';

export const MIN_GAP_MS = 1000;

export const TTL = {
  search: 30 * 60 * 1000,
  trending: 60 * 60 * 1000,
  upcoming: 6 * 60 * 60 * 1000,
  work: 24 * 60 * 60 * 1000,
  readNext: 24 * 60 * 60 * 1000,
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

/** Waits its turn in the queue, then fetches JSON. An aborted request gives up its turn. */
function pacedFetch(url: string, signal?: AbortSignal): Promise<unknown> {
  const run = async () => {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const wait = lastStart + MIN_GAP_MS - Date.now();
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

const inflight = new Map<string, Promise<unknown>>();

/**
 * Cached GET. `parse` turns the raw JSON into what is cached and returned, so the cache never holds
 * more than Loft uses.
 */
export async function getJson<T>(url: string, ttlMs: number, parse: (json: unknown) => T, signal?: AbortSignal): Promise<T> {
  const hit = cacheGet<T>(store(), CACHE_KEY, url);
  if (hit !== undefined) return hit;
  let pending = inflight.get(url) as Promise<T> | undefined;
  if (!pending) {
    pending = pacedFetch(url, signal)
      .then((json) => {
        const value = parse(json);
        cacheSet(store(), CACHE_KEY, url, value, ttlMs);
        return value;
      })
      .finally(() => inflight.delete(url));
    inflight.set(url, pending);
  }
  return pending;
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
