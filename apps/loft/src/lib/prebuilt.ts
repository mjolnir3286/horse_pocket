/**
 * Daily Open Library lists published with Loft (`public/data/open-library-lists.json`).
 * The collector in `collector/` writes the file. The app reads it first and asks Open Library
 * only when a list is missing or older than LIST_MAX_AGE_MS. Search, author pages,
 * followed-author works, and book details stay live.
 *
 * Books are rebuilt with `cleanBook`, so the file can only carry the fields Loft already shows.
 * Cover images are not stored: a book keeps its numeric cover id, and the cover still loads
 * from covers.openlibrary.org.
 */
import { cleanBook, type Book } from './books.ts';

/** Public path under the app base. Vite copies `public/data/` into the build. */
export const LISTS_FILE = 'data/open-library-lists.json';

/**
 * How long a collected list may be served before the browser asks Open Library.
 * The collector runs once a day. Seven days still serves the last good file through a few
 * missed runs, then the live fallback takes over.
 */
export const LIST_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** A fetchedAt this far in the future is clock junk, not a fresh list. */
const FUTURE_SKEW_MS = 5 * 60 * 1000;

/** Cap per list when reading a file, above the collector's request limits (40 and 24). */
export const LIST_BOOK_CAP = 50;

/**
 * File-level credit, in the same shape as Couch's collector attribution.
 * Open Library's catalog was dedicated to the public domain. The Internet Archive says it
 * asserts no new rights over the database: https://openlibrary.org/developers/licensing
 */
export const LOFT_LISTS_ATTRIBUTION = {
  openLibrary:
    'Book data from Open Library (https://openlibrary.org), a project of the Internet Archive. The catalog is dedicated to the public domain.',
  license: 'https://openlibrary.org/developers/licensing',
} as const;

export interface LoftListsAttribution {
  openLibrary: string;
  license: string;
}

export interface CollectedList {
  fetchedAt: string;
  books: Book[];
}

export interface LoftListsFile {
  generatedAt: string;
  /** Present on files the collector writes. Older or hand-trimmed files may omit it. */
  attribution?: LoftListsAttribution;
  upcoming: CollectedList | null;
  /** Weekly Popular list. Daily and monthly are not stored. */
  popular: CollectedList | null;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function iso(v: unknown): string | null {
  if (typeof v !== 'string' || v.length > 40) return null;
  const ms = Date.parse(v);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

function parseList(raw: unknown): CollectedList | null {
  if (!isRecord(raw)) return null;
  const fetchedAt = iso(raw.fetchedAt);
  if (!fetchedAt || !Array.isArray(raw.books)) return null;
  const books: Book[] = [];
  const seen = new Set<string>();
  for (const item of raw.books) {
    const book = cleanBook(item);
    if (!book || seen.has(book.key)) continue;
    seen.add(book.key);
    books.push(book);
    if (books.length >= LIST_BOOK_CAP) break;
  }
  return { fetchedAt, books };
}

function parseAttribution(raw: unknown): LoftListsAttribution | undefined {
  if (!isRecord(raw)) return undefined;
  const openLibrary = typeof raw.openLibrary === 'string' ? raw.openLibrary.trim().slice(0, 500) : '';
  const license = typeof raw.license === 'string' ? raw.license.trim().slice(0, 500) : '';
  return openLibrary && license ? { openLibrary, license } : undefined;
}

/** Rebuilds a lists file from known fields. Returns null when the file is not usable. */
export function parsePrebuiltFile(json: unknown): LoftListsFile | null {
  if (!isRecord(json)) return null;
  const generatedAt = iso(json.generatedAt);
  if (!generatedAt) return null;
  const attribution = parseAttribution(json.attribution);
  return {
    generatedAt,
    ...(attribution ? { attribution } : {}),
    upcoming: parseList(json.upcoming),
    popular: parsePopular(json.popular),
  };
}

/**
 * The weekly Popular list. A current file stores that list directly. A file from before
 * Discover dropped Daily and Monthly stores `{ daily, weekly, monthly }`; only weekly is kept.
 */
function parsePopular(raw: unknown): CollectedList | null {
  const direct = parseList(raw);
  if (direct) return direct;
  return isRecord(raw) ? parseList(raw.weekly) : null;
}

/**
 * Books from a list that is still fresh, or null when the caller should ask Open Library.
 * An empty fresh list is returned as-is, so a real empty result does not trigger a live call.
 */
export function freshBooks(list: CollectedList | null | undefined, now = Date.now()): Book[] | null {
  if (!list) return null;
  const fetched = Date.parse(list.fetchedAt);
  if (!Number.isFinite(fetched)) return null;
  const age = now - fetched;
  if (age > LIST_MAX_AGE_MS || age < -FUTURE_SKEW_MS) return null;
  return list.books;
}

/**
 * Uses the prebuilt books when `fromFile` is an array (including empty).
 * Calls `live` only when the file list is missing or stale (`fromFile === null`).
 */
export async function resolveList(fromFile: Book[] | null, live: () => Promise<Book[]>): Promise<Book[]> {
  if (fromFile !== null) return fromFile;
  return live();
}

/** Followed-author upcoming stays live. The shared recent list uses the file when it is fresh. */
export function upcomingFromFile(file: LoftListsFile | null, followedOnly: boolean, now = Date.now()): 'followed' | 'file' | 'live' {
  if (followedOnly) return 'followed';
  return freshBooks(file?.upcoming ?? null, now) !== null ? 'file' : 'live';
}

/** The weekly Popular list. A fresh file is `file`; anything else is a live Open Library read. */
export function popularFromFile(file: LoftListsFile | null, now = Date.now()): 'file' | 'live' {
  return freshBooks(file?.popular ?? null, now) !== null ? 'file' : 'live';
}
