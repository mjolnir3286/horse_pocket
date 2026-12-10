/**
 * Tab number badges for Loft (#175 item 2). Pure TypeScript, so `node --test` can run it.
 * The shared TabBar shows a badge only when it is above 0, and "99+" above 99.
 *
 * - Upcoming: releases by authors you follow, from last year onward, as the Followed authors filter lists them.
 *   Undefined until those works have loaded, so the badge is hidden rather than showing a false 0.
 * - Readlist: books on the Readlist, finished ones included.
 * - Authors: authors you follow.
 * - Discover: none.
 */
import type { Book } from './books.ts';

export interface LoftBadges {
  upcoming?: number;
  readlist: number;
  authors: number;
}

/** Distinct followed-author works from last year onward. */
export function countFollowedReleases(works: readonly Pick<Book, 'key' | 'year'>[], thisYear: number): number {
  const keys = new Set<string>();
  for (const b of works) if (b.year !== null && b.year >= thisYear - 1) keys.add(b.key);
  return keys.size;
}

export function loftBadges(input: {
  libraryCount: number;
  followCount: number;
  /** Null until the followed authors' works have loaded. */
  followedWorks: readonly Pick<Book, 'key' | 'year'>[] | null;
  thisYear: number;
}): LoftBadges {
  return {
    upcoming: input.followedWorks ? countFollowedReleases(input.followedWorks, input.thisYear) : undefined,
    readlist: input.libraryCount,
    authors: input.followCount,
  };
}
