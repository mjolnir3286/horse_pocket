/**
 * The followed authors' works, read from the cache only (#210 review). Used at start so the Upcoming tab badge can
 * show without a network request. The lazy fetch (Authors tab, Followed authors filter) stays the only thing that
 * asks Open Library.
 *
 * The works are fetched in chunks of 40 authors, one cached entry per chunk. Only when every chunk is cached and
 * unexpired is the whole list known; otherwise null, and the badge stays hidden until the lazy fetch loads it.
 */
import type { Book, FollowedAuthor } from './books.ts';
import { authorsWorksUrl } from './openLibrary.ts';

export const FOLLOWED_CHUNK = 40;

/** The cache keys (request URLs) for the followed authors' works, in order. */
export function followedChunkUrls(follows: readonly FollowedAuthor[], thisYear: number): string[] {
  const urls: string[] = [];
  for (let i = 0; i < follows.length; i += FOLLOWED_CHUNK) {
    const url = authorsWorksUrl(follows.slice(i, i + FOLLOWED_CHUNK).map((f) => f.key), thisYear);
    if (url) urls.push(url);
  }
  return urls;
}

/** All cached chunks joined, or null when there are no follows or any chunk is missing. */
export function joinCachedChunks(chunks: readonly (readonly Book[] | undefined)[]): Book[] | null {
  if (chunks.length === 0) return null;
  const out: Book[] = [];
  for (const c of chunks) {
    if (c === undefined) return null;
    out.push(...c);
  }
  return out;
}
