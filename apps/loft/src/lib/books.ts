/**
 * Loft's saved data: the Readlist, followed authors, and their sanitizers. Pure TypeScript with no
 * React or `@hp/shared` runtime imports, so `node --test` can run it. Everything read from storage or
 * an imported backup is rebuilt from known fields here. No URLs are stored: cover links are built
 * from a numeric cover id at render time (see `coverUrl` in openLibrary.ts).
 */

export const APP_PREFIX = 'loft_';
/** The Readlist (To Read and Read shelves). */
export const LIBRARY_KEY = 'loft_library_v1';
/** Followed authors. */
export const FOLLOWS_KEY = 'loft_follows_v1';
/** Sort and filter choices for every tab, plus the Popular period. */
export const VIEW_KEY = 'loft_view_v1';
/** Open Library response cache with expiry times. Not part of a backup. */
export const CACHE_KEY = 'loft_cache_v1';

/** Loft's own data version, written into backups. Bump it when the shape changes. */
export const DATA_VERSION = 1;

export const LIMITS = {
  title: 300,
  author: 200,
  authors: 10,
  subjects: 8,
  subject: 80,
  series: 200,
  notes: 4000,
  library: 5000,
  follows: 500,
} as const;

export type Shelf = 'toRead' | 'read';
export type BookFormat = 'print' | 'ebook' | 'audio';
export const BOOK_FORMATS: readonly BookFormat[] = ['print', 'ebook', 'audio'];

export interface AuthorRef {
  /** Open Library author id such as `OL79034A`, or null when the source didn't give one. */
  key: string | null;
  name: string;
}

/** A book as Loft shows it. The key is the Open Library work (`/works/OL…W`) or `local:…` for a manual entry. */
export interface Book {
  key: string;
  title: string;
  authors: AuthorRef[];
  year: number | null;
  coverId: number | null;
  /** Preferred edition (`OL…M`), used for its cover and ISBN. */
  editionKey: string | null;
  isbn: string | null;
  formats: BookFormat[];
  subjects: string[];
  series: string | null;
}

export interface LibraryItem extends Book {
  shelf: Shelf;
  /** 1 to 5, or null when unrated. */
  rating: number | null;
  notes: string;
  addedAt: string;
  updatedAt: string;
  shelfChangedAt: string;
  /** When the book moved to Read. Null on the To Read shelf. */
  readAt: string | null;
}

export interface FollowedAuthor {
  key: string;
  name: string;
  followedAt: string;
  /** The latest work already seen for this author. Null until the first check. */
  seenLatestKey: string | null;
}

export const WORK_KEY_RE = /^\/works\/OL\d{1,12}W$/;
export const LOCAL_KEY_RE = /^local:[a-z0-9]{6,40}$/;
export const AUTHOR_KEY_RE = /^OL\d{1,12}A$/;
export const EDITION_KEY_RE = /^OL\d{1,12}M$/;
const ISBN_RE = /^(\d{9}[\dX]|\d{13})$/;
const MIN_YEAR = 1;
/** Years past this are bad catalog data (Open Library has works dated 9981), so they count as unknown. */
export const MAX_YEAR = 2100;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Trims, collapses whitespace, drops control characters, and caps length. Empty becomes ''. */
export function cleanText(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  return v
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** Like cleanText but keeps line breaks (for notes). */
function cleanNotes(v: unknown): string {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').slice(0, LIMITS.notes);
}

export function cleanYear(v: unknown): number | null {
  const n = typeof v === 'string' && /^\d{1,4}$/.test(v.trim()) ? Number(v.trim()) : v;
  return typeof n === 'number' && Number.isInteger(n) && n >= MIN_YEAR && n <= MAX_YEAR ? n : null;
}

function cleanPositiveInt(v: unknown, max = 1_000_000_000): number | null {
  return typeof v === 'number' && Number.isInteger(v) && v > 0 && v < max ? v : null;
}

function cleanTimestamp(v: unknown): string | null {
  if (typeof v !== 'string' || v.length > 40) return null;
  const ms = Date.parse(v);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

export function cleanIsbn(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const s = v.replace(/[-\s]/g, '').toUpperCase();
  return ISBN_RE.test(s) ? s : null;
}

export function isBookKey(v: unknown): v is string {
  return typeof v === 'string' && (WORK_KEY_RE.test(v) || LOCAL_KEY_RE.test(v));
}

export function cleanAuthors(raw: unknown): AuthorRef[] {
  if (!Array.isArray(raw)) return [];
  const out: AuthorRef[] = [];
  for (const a of raw.slice(0, LIMITS.authors * 2)) {
    if (!isRecord(a)) continue;
    const name = cleanText(a.name, LIMITS.author);
    if (!name) continue;
    const key = typeof a.key === 'string' && AUTHOR_KEY_RE.test(a.key) ? a.key : null;
    out.push({ key, name });
    if (out.length >= LIMITS.authors) break;
  }
  return out;
}

function cleanFormats(raw: unknown): BookFormat[] {
  if (!Array.isArray(raw)) return [];
  return BOOK_FORMATS.filter((f) => raw.includes(f));
}

function cleanSubjects(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of raw) {
    const t = cleanText(s, LIMITS.subject);
    if (!t || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(t);
    if (out.length >= LIMITS.subjects) break;
  }
  return out;
}

/** Rebuilds a Book from known fields. Returns null without a valid key and a title. */
export function cleanBook(raw: unknown): Book | null {
  if (!isRecord(raw)) return null;
  if (!isBookKey(raw.key)) return null;
  const title = cleanText(raw.title, LIMITS.title);
  if (!title) return null;
  return {
    key: raw.key,
    title,
    authors: cleanAuthors(raw.authors),
    year: cleanYear(raw.year),
    coverId: cleanPositiveInt(raw.coverId),
    editionKey: typeof raw.editionKey === 'string' && EDITION_KEY_RE.test(raw.editionKey) ? raw.editionKey : null,
    isbn: cleanIsbn(raw.isbn),
    formats: cleanFormats(raw.formats),
    subjects: cleanSubjects(raw.subjects),
    series: cleanText(raw.series, LIMITS.series) || null,
  };
}

export function cleanLibraryItem(raw: unknown, now: Date = new Date()): LibraryItem | null {
  const book = cleanBook(raw);
  if (!book || !isRecord(raw)) return null;
  const shelf: Shelf = raw.shelf === 'read' ? 'read' : 'toRead';
  const rating = typeof raw.rating === 'number' && Number.isInteger(raw.rating) && raw.rating >= 1 && raw.rating <= 5 ? raw.rating : null;
  const fallback = now.toISOString();
  const addedAt = cleanTimestamp(raw.addedAt) ?? fallback;
  const shelfChangedAt = cleanTimestamp(raw.shelfChangedAt) ?? addedAt;
  return {
    ...book,
    shelf,
    rating,
    notes: cleanNotes(raw.notes),
    addedAt,
    updatedAt: cleanTimestamp(raw.updatedAt) ?? addedAt,
    shelfChangedAt,
    readAt: shelf === 'read' ? cleanTimestamp(raw.readAt) ?? shelfChangedAt : null,
  };
}

function cleanList<T extends { key: string }>(raw: unknown, clean: (item: unknown) => T | null, cap: number): T[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of raw) {
    const c = clean(item);
    if (!c || seen.has(c.key)) continue;
    seen.add(c.key);
    out.push(c);
    if (out.length >= cap) break;
  }
  return out;
}

export function cleanLibrary(raw: unknown): LibraryItem[] {
  return cleanList(raw, (item) => cleanLibraryItem(item), LIMITS.library);
}

export function cleanFollow(raw: unknown): FollowedAuthor | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.key !== 'string' || !AUTHOR_KEY_RE.test(raw.key)) return null;
  const name = cleanText(raw.name, LIMITS.author);
  if (!name) return null;
  return {
    key: raw.key,
    name,
    followedAt: cleanTimestamp(raw.followedAt) ?? new Date().toISOString(),
    seenLatestKey: typeof raw.seenLatestKey === 'string' && WORK_KEY_RE.test(raw.seenLatestKey) ? raw.seenLatestKey : null,
  };
}

export function cleanFollows(raw: unknown): FollowedAuthor[] {
  return cleanList(raw, cleanFollow, LIMITS.follows);
}

/** A random local id for a manual entry. */
export function newLocalKey(random: () => number = Math.random): string {
  let id = '';
  while (id.length < 16) id += Math.floor(random() * 36).toString(36);
  return `local:${id}`;
}

/** Builds a manual entry from the add form. Returns null without a title. */
export function manualBook(input: { title: string; author: string; year: string }, key: string = newLocalKey()): Book | null {
  const title = cleanText(input.title, LIMITS.title);
  if (!title) return null;
  const author = cleanText(input.author, LIMITS.author);
  return {
    key,
    title,
    authors: author ? [{ key: null, name: author }] : [],
    year: cleanYear(input.year),
    coverId: null,
    editionKey: null,
    isbn: null,
    formats: [],
    subjects: [],
    series: null,
  };
}

/** Adds or moves a book to a shelf, keeping rating and notes when it was already there. */
export function placeOnShelf(library: readonly LibraryItem[], book: Book, shelf: Shelf, now: Date = new Date()): LibraryItem[] {
  const ts = now.toISOString();
  const existing = library.find((b) => b.key === book.key);
  if (existing) {
    if (existing.shelf === shelf) return [...library];
    return library.map((b) =>
      b.key === book.key ? { ...b, shelf, shelfChangedAt: ts, updatedAt: ts, readAt: shelf === 'read' ? ts : null } : b
    );
  }
  const item: LibraryItem = {
    ...book,
    shelf,
    rating: null,
    notes: '',
    addedAt: ts,
    updatedAt: ts,
    shelfChangedAt: ts,
    readAt: shelf === 'read' ? ts : null,
  };
  return [item, ...library].slice(0, LIMITS.library);
}

export function updateItem(
  library: readonly LibraryItem[],
  key: string,
  patch: { rating?: number | null; notes?: string },
  now: Date = new Date()
): LibraryItem[] {
  return library.map((b) => {
    if (b.key !== key) return b;
    const next = cleanLibraryItem({ ...b, ...patch, updatedAt: now.toISOString() }, now);
    return next ?? b;
  });
}

export function followAuthor(follows: readonly FollowedAuthor[], author: { key: string; name: string }, now: Date = new Date()): FollowedAuthor[] {
  if (follows.some((f) => f.key === author.key)) return [...follows];
  const f = cleanFollow({ key: author.key, name: author.name, followedAt: now.toISOString(), seenLatestKey: null });
  return f ? [...follows, f].slice(0, LIMITS.follows) : [...follows];
}

// ---- Backup ----

export interface LoftBackupData {
  library: LibraryItem[];
  follows: FollowedAuthor[];
  /** Raw view state; the app sanitizes it with sanitizeView. */
  view: unknown;
}

/**
 * Rebuilds backup data from known fields only. Accepts the shared-format section data and the older
 * per-app shape from #19 (`{ app: 'loft', version, exportedAt, library, follows, settings }`).
 * Returns null when it isn't an object or holds nothing usable.
 */
export function readLoftData(raw: unknown): LoftBackupData | null {
  if (!isRecord(raw)) return null;
  const hasAny = 'library' in raw || 'follows' in raw;
  if (!hasAny) return null;
  return {
    library: cleanLibrary(raw.library),
    follows: cleanFollows(raw.follows),
    view: isRecord(raw.view) ? raw.view : isRecord(raw.settings) ? raw.settings : null,
  };
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function importSummary(data: LoftBackupData, exportedAt: string): string {
  const read = data.library.filter((b) => b.shelf === 'read').length;
  const parsed = exportedAt ? new Date(exportedAt) : null;
  const when = parsed && !Number.isNaN(parsed.getTime()) ? ` from ${parsed.toLocaleDateString()}` : '';
  return `Backup${when}: ${count(data.library.length, 'book', 'books')} (${read} read) and ${count(
    data.follows.length,
    'followed author',
    'followed authors'
  )}. This replaces your Readlist, followed authors, and sort choices on this device.`;
}
