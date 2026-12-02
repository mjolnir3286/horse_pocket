/**
 * Read Next: suggestions from the books on the Read shelf. Open Library has no recommendations
 * endpoint, so Loft asks for other works by the same authors and books that share the top subjects,
 * then ranks them by overlap. Subjects are crowd-edited, so results are rough. Pure TypeScript.
 */
import type { Book, LibraryItem } from './books.ts';

export const READ_NEXT_AUTHORS = 3;
export const READ_NEXT_SUBJECTS = 2;
export const READ_NEXT_MAX = 20;

/** Subjects too broad to say anything about taste. */
const BROAD_SUBJECTS = new Set(
  ['fiction', 'nonfiction', 'non-fiction', 'general', 'literature', 'english literature', 'american literature', 'accessible book', 'protected daisy', 'in library', 'large type books', 'reading level-grade 12', 'new york times bestseller', 'new york times reviewed', 'open library staff picks', 'long now manual for civilization']
);

export function isUsefulSubject(s: string): boolean {
  const k = s.trim().toLowerCase();
  return k.length > 1 && !BROAD_SUBJECTS.has(k) && !k.startsWith('nyt:') && !k.includes('award');
}

function topCounts(values: readonly string[], n: number): string[] {
  const counts = new Map<string, { label: string; n: number }>();
  for (const v of values) {
    const k = v.toLowerCase();
    const c = counts.get(k);
    if (c) c.n++;
    else counts.set(k, { label: v, n: 1 });
  }
  return [...counts.values()]
    .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label))
    .slice(0, n)
    .map((c) => c.label);
}

export interface ReadNextPlan {
  authorKeys: string[];
  subjects: string[];
}

/** Which authors and subjects to ask about: the most common ones on the Read shelf. */
export function planReadNext(library: readonly LibraryItem[]): ReadNextPlan {
  const read = library.filter((b) => b.shelf === 'read');
  const authorKeys = topCounts(
    read.flatMap((b) => b.authors.map((a) => a.key).filter((k): k is string => k !== null)),
    READ_NEXT_AUTHORS
  );
  const subjects = topCounts(read.flatMap((b) => b.subjects.filter(isUsefulSubject)), READ_NEXT_SUBJECTS);
  return { authorKeys, subjects };
}

export interface Suggestion {
  book: Book;
  score: number;
  /** Short reason, e.g. "More by Frank Herbert". */
  because: string;
}

/**
 * Ranks candidates: 2 points per author shared with a Read book, 1 per shared top subject.
 * Anything already on the Readlist is skipped.
 */
export function rankReadNext(library: readonly LibraryItem[], candidates: readonly Book[], max = READ_NEXT_MAX): Suggestion[] {
  const onList = new Set(library.map((b) => b.key));
  const read = library.filter((b) => b.shelf === 'read');
  const readAuthors = new Map<string, string>();
  for (const b of read) for (const a of b.authors) if (a.key) readAuthors.set(a.key, a.name);
  const readSubjects = new Set(read.flatMap((b) => b.subjects.filter(isUsefulSubject).map((s) => s.toLowerCase())));
  const seen = new Set<string>();
  const out: Suggestion[] = [];
  for (const book of candidates) {
    if (onList.has(book.key) || seen.has(book.key)) continue;
    seen.add(book.key);
    const authorHits = book.authors.filter((a) => a.key && readAuthors.has(a.key));
    const subjectHits = book.subjects.filter((s) => readSubjects.has(s.toLowerCase()));
    const score = authorHits.length * 2 + subjectHits.length;
    if (score === 0) continue;
    const because = authorHits.length ? `More by ${authorHits[0].name}` : `Shares ${subjectHits[0]}`;
    out.push({ book, score, because });
  }
  return out.sort((a, b) => b.score - a.score || a.book.title.localeCompare(b.book.title)).slice(0, max);
}
