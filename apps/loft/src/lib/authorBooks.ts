/**
 * Books to show when a followed author is tapped: their upcoming works (this year or later) when there
 * are any, otherwise their most recent dated works. Pure TypeScript, so `node --test` can run it.
 */
import type { Book } from './books.ts';

export interface AuthorBooks {
  kind: 'upcoming' | 'latest';
  books: Book[];
}

/** How many latest works to list when the author has nothing upcoming. */
export const LATEST_LIMIT = 10;

const byYearDesc = (a: Book, b: Book) => (b.year ?? 0) - (a.year ?? 0);

/**
 * Picks the author's books from `works` (newest first from Open Library). Upcoming books come soonest
 * first; latest books come newest first, capped at `latestLimit`.
 */
export function authorBooks(works: readonly Book[], authorKey: string, thisYear: number, latestLimit = LATEST_LIMIT): AuthorBooks {
  const seen = new Set<string>();
  const mine: Book[] = [];
  for (const b of works) {
    if (seen.has(b.key) || !b.authors.some((a) => a.key === authorKey)) continue;
    seen.add(b.key);
    mine.push(b);
  }
  const upcoming = mine.filter((b) => b.year !== null && b.year >= thisYear).sort((a, b) => (a.year ?? 0) - (b.year ?? 0));
  if (upcoming.length > 0) return { kind: 'upcoming', books: upcoming };
  const latest = mine.filter((b) => b.year !== null).sort(byYearDesc).slice(0, Math.max(0, latestLimit));
  return { kind: 'latest', books: latest };
}
