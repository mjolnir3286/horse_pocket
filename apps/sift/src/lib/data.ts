/**
 * Sift's saved data: its shape, stores, and sanitizers. Pure TypeScript with no React or `@hp/shared`
 * runtime imports, so `node --test` can run it.
 *
 * The data lives in the `sift_data` IndexedDB database (named from `APP_ID`):
 * - `fields`: one record per setting or small value (`saveFields`): the translation, read chapters, and
 *   where reading left off.
 * - `bookmarks`, `highlights`, `notes`: one record per item (`saveList`), in saved order.
 * - the shared `achievements` store, which stays out of backups.
 * Reset app data deletes the whole database.
 */
import { BOOKS, bookById, chapterKey, parseChapterKey } from './books.ts';
import { DEFAULT_TRANSLATION, isTranslationId, type Ref, type TranslationId } from './bible.ts';

export const FIELDS_STORE = 'fields';
export const BOOKMARKS_STORE = 'bookmarks';
export const HIGHLIGHTS_STORE = 'highlights';
export const NOTES_STORE = 'notes';
export const LIST_STORES = [BOOKMARKS_STORE, HIGHLIGHTS_STORE, NOTES_STORE] as const;

/** IndexedDB version of `sift_data`. 1: fields, bookmarks, highlights, notes, and achievements. */
export const DB_VERSION = 1;

/** The app's own data version, written into backups. Bump it when the shape changes. */
export const DATA_VERSION = 1;

export const NOTE_MAX_LENGTH = 10000;
const MAX_ITEMS = 20000;

export const HIGHLIGHT_COLORS = ['yellow', 'green', 'blue', 'pink'] as const;
export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number];

export interface Bookmark {
  id: string;
  bookId: string;
  chapter: number;
  /** Null for a whole-chapter bookmark. */
  verse: number | null;
  createdAt: string;
}

export interface Highlight {
  /** `<book>.<chapter>.<verse>`, so a verse has at most one highlight. */
  id: string;
  bookId: string;
  chapter: number;
  verse: number;
  color: HighlightColor;
}

export interface Note {
  id: string;
  /** The verse or verses the note is about, or null for a standalone note. */
  ref: Ref | null;
  text: string;
  createdAt: string;
  updatedAt: string;
}

export interface LastRead {
  bookId: string;
  chapter: number;
}

export interface AppData {
  translation: TranslationId;
  /** Chapters marked read, as `<book>.<chapter>` keys (`JHN.3`). */
  read: string[];
  lastRead: LastRead | null;
  bookmarks: Bookmark[];
  highlights: Highlight[];
  notes: Note[];
}

export const EMPTY_DATA: AppData = { translation: DEFAULT_TRANSLATION, read: [], lastRead: null, bookmarks: [], highlights: [], notes: [] };

export function highlightId(bookId: string, chapter: number, verse: number): string {
  return `${bookId}.${chapter}.${verse}`;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const int = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) ? v : NaN);
const date = (v: unknown) => {
  const s = str(v, 40);
  return s && !Number.isNaN(Date.parse(s)) ? s : new Date(0).toISOString();
};

/** A chapter in range, or null. Verse numbers can't be checked without the text; 1 to 176 (Psalm 119) is allowed. */
function chapterOf(bookId: unknown, chapter: unknown): { bookId: string; chapter: number } | null {
  if (typeof bookId !== 'string') return null;
  const book = bookById(bookId);
  const c = int(chapter);
  if (!book || !(c >= 1 && c <= book.chapters)) return null;
  return { bookId: book.id, chapter: c };
}
const verseOk = (v: number) => v >= 1 && v <= 176;

export function sanitizeRef(raw: unknown): Ref | null {
  if (!isRecord(raw)) return null;
  const at = chapterOf(raw.bookId, raw.chapter);
  if (!at) return null;
  const ref: Ref = { ...at };
  const verse = int(raw.verse);
  if (verseOk(verse)) {
    ref.verse = verse;
    const end = int(raw.verseEnd);
    if (verseOk(end) && end > verse) ref.verseEnd = end;
  }
  return ref;
}

export function sanitizeBookmark(raw: unknown): Bookmark | null {
  if (!isRecord(raw)) return null;
  const id = str(raw.id, 80);
  const at = chapterOf(raw.bookId, raw.chapter);
  if (!id || !at) return null;
  const verse = int(raw.verse);
  return { id, ...at, verse: verseOk(verse) ? verse : null, createdAt: date(raw.createdAt) };
}

export function sanitizeHighlight(raw: unknown): Highlight | null {
  if (!isRecord(raw)) return null;
  const at = chapterOf(raw.bookId, raw.chapter);
  const verse = int(raw.verse);
  const color = HIGHLIGHT_COLORS.find((c) => c === raw.color);
  if (!at || !verseOk(verse) || !color) return null;
  return { id: highlightId(at.bookId, at.chapter, verse), ...at, verse, color };
}

export function sanitizeNote(raw: unknown): Note | null {
  if (!isRecord(raw)) return null;
  const id = str(raw.id, 80);
  const text = str(raw.text, NOTE_MAX_LENGTH);
  if (!id) return null;
  const ref = raw.ref == null ? null : sanitizeRef(raw.ref);
  if (!text.trim() && !ref) return null;
  return { id, ref, text, createdAt: date(raw.createdAt), updatedAt: date(raw.updatedAt ?? raw.createdAt) };
}

function list<T extends { id: string }>(raw: unknown, clean: (item: unknown) => T | null): T[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of raw.slice(0, MAX_ITEMS)) {
    const value = clean(item);
    if (!value || seen.has(value.id)) continue;
    seen.add(value.id);
    out.push(value);
  }
  return out;
}

/**
 * Rebuilds data from known fields only, from anything untrusted (storage or an imported backup).
 * Never copies unknown fields across. Returns null if the input isn't usable.
 */
export function sanitizeData(raw: unknown): AppData | null {
  if (!isRecord(raw)) return null;
  const read = Array.isArray(raw.read)
    ? [...new Set(raw.read.slice(0, 2000).filter((k): k is string => typeof k === 'string' && parseChapterKey(k) !== null))]
    : [];
  const last = isRecord(raw.lastRead) ? chapterOf(raw.lastRead.bookId, raw.lastRead.chapter) : null;
  return {
    translation: isTranslationId(raw.translation) ? raw.translation : DEFAULT_TRANSLATION,
    read,
    lastRead: last,
    bookmarks: list(raw.bookmarks, sanitizeBookmark),
    highlights: list(raw.highlights, sanitizeHighlight),
    notes: list(raw.notes, sanitizeNote),
  };
}

/** The field-store values for this data (`saveFields`). */
export function dataFields(data: AppData): Record<string, unknown> {
  return { translation: data.translation, read: data.read, lastRead: data.lastRead };
}

// ---------- Reading progress ----------

/** Read chapters of one book, out of its chapter count. */
export function bookProgress(read: ReadonlySet<string>, bookId: string): { done: number; total: number } {
  const book = bookById(bookId);
  if (!book) return { done: 0, total: 0 };
  let done = 0;
  for (let c = 1; c <= book.chapters; c++) if (read.has(`${bookId}.${c}`)) done++;
  return { done, total: book.chapters };
}

/** Marks every chapter of a book read, or clears them all. */
export function setBookRead(read: readonly string[], bookId: string, on: boolean): string[] {
  const book = bookById(bookId);
  if (!book) return [...read];
  const prefix = `${bookId}.`;
  const rest = read.filter((k) => !k.startsWith(prefix));
  if (!on) return rest;
  for (let c = 1; c <= book.chapters; c++) rest.push(`${bookId}.${c}`);
  return rest;
}

export function toggleKey(keys: readonly string[], key: string, on: boolean): string[] {
  const rest = keys.filter((k) => k !== key);
  return on ? [...rest, key] : rest;
}

// ---------- Continue reading ----------

/** Every chapter in canonical order, Genesis 1 to Revelation 22. */
const CHAPTER_ORDER: readonly LastRead[] = BOOKS.flatMap((b) => Array.from({ length: b.chapters }, (_, i) => ({ bookId: b.id, chapter: i + 1 })));

/**
 * Where "Continue reading" moves after `from` is marked read: the next unread chapter after it in canonical
 * order. If every later chapter is read, the first unread chapter from Genesis 1. Null when every chapter is read
 * (or `from` isn't a real chapter), so the caller leaves `lastRead` as it is.
 */
export function nextUnreadAfter(read: ReadonlySet<string>, from: LastRead): LastRead | null {
  const at = CHAPTER_ORDER.findIndex((c) => c.bookId === from.bookId && c.chapter === from.chapter);
  if (at < 0) return null;
  const n = CHAPTER_ORDER.length;
  for (let step = 1; step <= n; step++) {
    const c = CHAPTER_ORDER[(at + step) % n];
    if (!read.has(chapterKey(c.bookId, c.chapter))) return { bookId: c.bookId, chapter: c.chapter };
  }
  return null;
}

const sameChapter = (a: LastRead | null, b: LastRead) => a !== null && a.bookId === b.bookId && a.chapter === b.chapter;

/**
 * `lastRead` after a chapter is opened. Chapters opened directly in Read (contents, Continue reading,
 * previous/next) become the new spot; jumps from elsewhere (Daily Bread, Timeline, Bookmarks, Search, Notes)
 * leave it alone.
 */
export function lastReadAfterOpen(lastRead: LastRead | null, chapter: LastRead, via: 'read' | 'jump'): LastRead | null {
  if (via === 'jump' || sameChapter(lastRead, chapter)) return lastRead;
  return { bookId: chapter.bookId, chapter: chapter.chapter };
}

/**
 * `lastRead` after chapters were marked read or unread. When the spot itself is marked read (in the reader or
 * contents, or by marking its whole book read) and is now read, it moves on with `nextUnreadAfter`; otherwise, and
 * when every chapter is read, it stays.
 */
export function lastReadAfterMark(
  lastRead: LastRead | null,
  read: readonly string[],
  on: boolean,
  /** The chapter marked, or the book marked when `chapter` is left out. */
  marked: { bookId: string; chapter?: number }
): LastRead | null {
  if (!lastRead || !on) return lastRead;
  if (marked.bookId !== lastRead.bookId || (marked.chapter !== undefined && marked.chapter !== lastRead.chapter)) return lastRead;
  const done = new Set(read);
  if (!done.has(chapterKey(lastRead.bookId, lastRead.chapter))) return lastRead;
  return nextUnreadAfter(done, lastRead) ?? lastRead;
}
