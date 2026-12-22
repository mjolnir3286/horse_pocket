/**
 * Founding's saved data: its shape, stores, and sanitizers. Pure TypeScript with no React or `@hp/shared`
 * runtime imports, so `node --test` can run it.
 *
 * The data lives in the `founding_data` IndexedDB database (named from `APP_ID`):
 * - `fields`: read sections and where reading left off.
 * - `bookmarks`, `highlights`, `notes`: one record per item (`saveList`), in saved order.
 * - the shared `achievements` store, which stays out of backups.
 * Reset app data deletes the whole database.
 */
import { SECTION_ORDER, docById, parseSectionKey, sectionKey, sectionOf } from './catalog.ts';
import type { Ref } from './library.ts';

export const FIELDS_STORE = 'fields';
export const BOOKMARKS_STORE = 'bookmarks';
export const HIGHLIGHTS_STORE = 'highlights';
export const NOTES_STORE = 'notes';
export const LIST_STORES = [BOOKMARKS_STORE, HIGHLIGHTS_STORE, NOTES_STORE] as const;

/** IndexedDB version of `founding_data`. 1: fields, bookmarks, highlights, notes, and achievements. */
export const DB_VERSION = 1;

/** The app's own data version, written into backups. Bump it when the shape changes. */
export const DATA_VERSION = 1;

export const NOTE_MAX_LENGTH = 10000;
const MAX_ITEMS = 20000;

export const HIGHLIGHT_COLORS = ['yellow', 'green', 'blue', 'pink'] as const;
export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number];

export interface Bookmark {
  id: string;
  docId: string;
  sectionId: string;
  /** Null for a whole-section bookmark. */
  para: number | null;
  createdAt: string;
}

export interface Highlight {
  /** `<doc>/<section>/<paragraph>`, so a paragraph has at most one highlight. */
  id: string;
  docId: string;
  sectionId: string;
  para: number;
  color: HighlightColor;
}

export interface Note {
  id: string;
  /** The paragraph or paragraphs the note is about, or null for a standalone note. */
  ref: Ref | null;
  text: string;
  createdAt: string;
  updatedAt: string;
}

export interface LastRead {
  docId: string;
  sectionId: string;
}

export interface AppData {
  /** Sections marked read, as `<doc>/<section>` keys (`federalist/51`). */
  read: string[];
  lastRead: LastRead | null;
  bookmarks: Bookmark[];
  highlights: Highlight[];
  notes: Note[];
}

export const EMPTY_DATA: AppData = { read: [], lastRead: null, bookmarks: [], highlights: [], notes: [] };

export function highlightId(docId: string, sectionId: string, para: number): string {
  return `${docId}/${sectionId}/${para}`;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const int = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) ? v : NaN);
const date = (v: unknown) => {
  const s = str(v, 40);
  return s && !Number.isNaN(Date.parse(s)) ? s : new Date(0).toISOString();
};

/** A real section, or null. Paragraph numbers can't be checked without the text; 1 to 500 is allowed. */
function sectionAt(docId: unknown, sectionId: unknown): { docId: string; sectionId: string } | null {
  if (typeof docId !== 'string' || typeof sectionId !== 'string' || !sectionOf(docId, sectionId)) return null;
  return { docId, sectionId };
}
const paraOk = (v: number) => v >= 1 && v <= 500;

export function sanitizeRef(raw: unknown): Ref | null {
  if (!isRecord(raw)) return null;
  const at = sectionAt(raw.docId, raw.sectionId);
  if (!at) return null;
  const ref: Ref = { ...at };
  const para = int(raw.para);
  if (paraOk(para)) {
    ref.para = para;
    const end = int(raw.paraEnd);
    if (paraOk(end) && end > para) ref.paraEnd = end;
  }
  return ref;
}

export function sanitizeBookmark(raw: unknown): Bookmark | null {
  if (!isRecord(raw)) return null;
  const id = str(raw.id, 80);
  const at = sectionAt(raw.docId, raw.sectionId);
  if (!id || !at) return null;
  const para = int(raw.para);
  return { id, ...at, para: paraOk(para) ? para : null, createdAt: date(raw.createdAt) };
}

export function sanitizeHighlight(raw: unknown): Highlight | null {
  if (!isRecord(raw)) return null;
  const at = sectionAt(raw.docId, raw.sectionId);
  const para = int(raw.para);
  const color = HIGHLIGHT_COLORS.find((c) => c === raw.color);
  if (!at || !paraOk(para) || !color) return null;
  return { id: highlightId(at.docId, at.sectionId, para), ...at, para, color };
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
    ? [...new Set(raw.read.slice(0, 2000).filter((k): k is string => typeof k === 'string' && parseSectionKey(k) !== null))]
    : [];
  const last = isRecord(raw.lastRead) ? sectionAt(raw.lastRead.docId, raw.lastRead.sectionId) : null;
  return {
    read,
    lastRead: last,
    bookmarks: list(raw.bookmarks, sanitizeBookmark),
    highlights: list(raw.highlights, sanitizeHighlight),
    notes: list(raw.notes, sanitizeNote),
  };
}

/** The field-store values for this data (`saveFields`). */
export function dataFields(data: AppData): Record<string, unknown> {
  return { read: data.read, lastRead: data.lastRead };
}

// ---------- Reading progress ----------

/** Read sections of one document, out of its section count. */
export function docProgress(read: ReadonlySet<string>, docId: string): { done: number; total: number } {
  const doc = docById(docId);
  if (!doc) return { done: 0, total: 0 };
  const done = doc.sections.filter((s) => read.has(sectionKey(docId, s.id))).length;
  return { done, total: doc.sections.length };
}

/** Marks every section of a document read, or clears them all. */
export function setDocRead(read: readonly string[], docId: string, on: boolean): string[] {
  const doc = docById(docId);
  if (!doc) return [...read];
  const rest = read.filter((k) => !k.startsWith(docId + '/'));
  return on ? [...rest, ...doc.sections.map((s) => sectionKey(docId, s.id))] : rest;
}

export function toggleKey(keys: readonly string[], key: string, on: boolean): string[] {
  const rest = keys.filter((k) => k !== key);
  return on ? [...rest, key] : rest;
}

// ---------- Continue reading ----------

/**
 * Where "Continue reading" moves after `from` is marked read: the next unread section after it in library
 * order, wrapping to the start. Null when everything is read (or `from` isn't a real section).
 */
export function nextUnreadAfter(read: ReadonlySet<string>, from: LastRead): LastRead | null {
  const at = SECTION_ORDER.findIndex((s) => s.docId === from.docId && s.sectionId === from.sectionId);
  if (at < 0) return null;
  const n = SECTION_ORDER.length;
  for (let step = 1; step <= n; step++) {
    const s = SECTION_ORDER[(at + step) % n];
    if (!read.has(sectionKey(s.docId, s.sectionId))) return { docId: s.docId, sectionId: s.sectionId };
  }
  return null;
}

const sameSection = (a: LastRead | null, b: LastRead) => a !== null && a.docId === b.docId && a.sectionId === b.sectionId;

/**
 * `lastRead` after a section is opened. Sections opened in Read itself become the new spot; jumps from
 * elsewhere (Daily, Timeline, Bookmarks, Search, Notes) leave it alone.
 */
export function lastReadAfterOpen(lastRead: LastRead | null, section: LastRead, via: 'read' | 'jump'): LastRead | null {
  if (via === 'jump' || sameSection(lastRead, section)) return lastRead;
  return { docId: section.docId, sectionId: section.sectionId };
}

/** `lastRead` after sections were marked: when the spot itself is now read, it moves on. */
export function lastReadAfterMark(
  lastRead: LastRead | null,
  read: readonly string[],
  on: boolean,
  /** The section marked, or the document marked when `sectionId` is left out. */
  marked: { docId: string; sectionId?: string }
): LastRead | null {
  if (!lastRead || !on) return lastRead;
  if (marked.docId !== lastRead.docId || (marked.sectionId !== undefined && marked.sectionId !== lastRead.sectionId)) return lastRead;
  const done = new Set(read);
  if (!done.has(sectionKey(lastRead.docId, lastRead.sectionId))) return lastRead;
  return nextUnreadAfter(done, lastRead) ?? lastRead;
}
