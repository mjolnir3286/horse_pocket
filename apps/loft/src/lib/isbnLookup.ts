/**
 * Rate-limited ISBN lookups for the add card.
 *
 * - Only a checked ISBN is looked up (see `checkIsbn`); the card asks after a pause in typing or on blur,
 *   never on every keystroke.
 * - Each ISBN is asked at most once per session. Answers (a match or no match) and failures are kept in
 *   memory, so typing the same ISBN again does not call Open Library. Matches and misses are also kept in
 *   the Open Library cache (`TTL.isbn`) across sessions by `getJson`.
 * - Requests go through Loft's paced queue (client.ts, about one per second) and can be aborted. An
 *   aborted lookup is not remembered, so it can run once more later.
 */
import type { Book } from './books.ts';
import { isbnLookupUrl, parseIsbnLookup } from './openLibrary.ts';

export type IsbnLookupResult = { status: 'match'; book: Book } | { status: 'none' } | { status: 'error'; error: unknown };

type Fetcher = (url: string, ttlMs: number, parse: (json: unknown) => Book | null, signal?: AbortSignal) => Promise<Book | null>;

const isAbortError = (e: unknown) => typeof e === 'object' && e !== null && (e as { name?: unknown }).name === 'AbortError';

export function createIsbnLookup(fetcher: Fetcher, ttlMs: number) {
  const settled = new Map<string, IsbnLookupResult>();
  let requests = 0;
  return {
    /** Cached answer for this ISBN, if it was already asked this session. */
    peek(isbn: string): IsbnLookupResult | undefined {
      return settled.get(isbn);
    },
    /** How many lookups reached the fetcher (for tests). */
    get requests() {
      return requests;
    },
    async lookup(isbn: string, signal?: AbortSignal): Promise<IsbnLookupResult> {
      const known = settled.get(isbn);
      if (known) return known;
      const url = isbnLookupUrl(isbn);
      if (!url) return { status: 'none' };
      requests++;
      try {
        const book = await fetcher(url, ttlMs, parseIsbnLookup, signal);
        const result: IsbnLookupResult = book ? { status: 'match', book } : { status: 'none' };
        settled.set(isbn, result);
        return result;
      } catch (error) {
        if (isAbortError(error)) throw error;
        const result: IsbnLookupResult = { status: 'error', error };
        settled.set(isbn, result);
        return result;
      }
    },
  };
}
