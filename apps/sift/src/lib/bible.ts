/**
 * Bible text: loading a translation, references, and search. Pure TypeScript with no React or
 * `@hp/shared` imports, so `node --test` can run it.
 */
import { BOOKS, bookById, findBook, type BookDef, type Testament } from './books.ts';

export type TranslationId = 'web' | 'kjv';

export const TRANSLATIONS: readonly { id: TranslationId; label: string; name: string }[] = [
  { id: 'web', label: 'WEB', name: 'World English Bible' },
  { id: 'kjv', label: 'KJV', name: 'King James Version' },
];

export const DEFAULT_TRANSLATION: TranslationId = 'web';

export function isTranslationId(value: unknown): value is TranslationId {
  return value === 'web' || value === 'kjv';
}

/** One translation: books[b][c][v] is the text of chapter c + 1, verse v + 1 ("" for a verse it leaves out). */
export interface BibleText {
  id: TranslationId;
  name: string;
  books: string[][][];
}

/** A place in the Bible. `verse` is missing for a whole chapter; `verseEnd` marks a range. */
export interface Ref {
  bookId: string;
  chapter: number;
  verse?: number;
  verseEnd?: number;
}

/** Checks the shape of a downloaded translation file: 66 books, each with its chapters, all strings. */
export function validateBible(raw: unknown, id: TranslationId): BibleText | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { books, name } = raw as { books?: unknown; name?: unknown };
  if (!Array.isArray(books) || books.length !== BOOKS.length) return null;
  for (let b = 0; b < BOOKS.length; b++) {
    const chapters = books[b];
    if (!Array.isArray(chapters) || chapters.length !== BOOKS[b].chapters) return null;
    for (const verses of chapters) {
      if (!Array.isArray(verses) || verses.length === 0 || verses.some((v) => typeof v !== 'string')) return null;
    }
  }
  return { id, name: typeof name === 'string' ? name : id.toUpperCase(), books: books as string[][][] };
}

/** The verses of one chapter, or null if the chapter doesn't exist. */
export function chapterVerses(bible: BibleText, bookId: string, chapter: number): string[] | null {
  const book = bookById(bookId);
  if (!book) return null;
  return bible.books[book.index]?.[chapter - 1] ?? null;
}

export function verseText(bible: BibleText, ref: Ref): string {
  const verses = chapterVerses(bible, ref.bookId, ref.chapter);
  if (!verses || !ref.verse) return '';
  const end = Math.max(ref.verse, ref.verseEnd ?? ref.verse);
  return verses
    .slice(ref.verse - 1, end)
    .filter(Boolean)
    .join(' ');
}

/** True when the book, chapter, and verses all exist (verse counts need the text). */
export function refExists(bible: BibleText, ref: Ref): boolean {
  const verses = chapterVerses(bible, ref.bookId, ref.chapter);
  if (!verses) return false;
  if (ref.verse === undefined) return true;
  const end = ref.verseEnd ?? ref.verse;
  return ref.verse >= 1 && end >= ref.verse && end <= verses.length;
}

/** "John 3:16", "1 Cor 13:4–7", "Ps 23". `short` uses the short book names. */
export function formatRef(ref: Ref, short = false): string {
  const book = bookById(ref.bookId);
  const name = book ? (short ? book.short : book.name) : ref.bookId;
  // One-chapter books still show the chapter, so references read the same everywhere.
  let text = `${name} ${ref.chapter}`;
  if (ref.verse) text += `:${ref.verse}`;
  if (ref.verse && ref.verseEnd && ref.verseEnd > ref.verse) text += `–${ref.verseEnd}`;
  return text;
}

const REF_PATTERN = /^\s*((?:[1-3]|i{1,3})?\s*[a-z][a-z .]*?)\s*(\d{1,3})(?:\s*[:.]\s*(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?)?\s*$/i;

/**
 * Reads a typed reference: "John 3:16", "Ps 23", "1 Cor 13:4", "Gen 1:1-3", "jn 3.16". Returns null when
 * it isn't one, or the book or chapter doesn't exist. Verse numbers are checked against the text later.
 */
export function parseReference(text: string): Ref | null {
  const m = REF_PATTERN.exec(text);
  if (!m) return null;
  let bookText = m[1].trim();
  // "I John", "II Kings": Roman numerals as the book number.
  bookText = bookText.replace(/^(i{1,3})\s+/i, (_, n: string) => String(n.length));
  const book: BookDef | undefined = findBook(bookText);
  if (!book) return null;
  const chapter = Number(m[2]);
  if (chapter < 1 || chapter > book.chapters) return null;
  const ref: Ref = { bookId: book.id, chapter };
  if (m[3]) {
    const verse = Number(m[3]);
    if (verse < 1) return null;
    ref.verse = verse;
    if (m[4]) {
      const end = Number(m[4]);
      if (end > verse) ref.verseEnd = end;
    }
  }
  return ref;
}

// ---------- Search ----------

export type SearchScope = 'all' | Testament | 'book';

export interface SearchHit {
  ref: Ref;
  text: string;
}

export interface SearchResult {
  /** A reference the query named, such as John 3:16, even when there are no word matches. */
  reference: Ref | null;
  hits: SearchHit[];
  /** All matches, including the ones past `limit`. */
  total: number;
}

/** Lowercase, straight quotes, no accents: what search compares. */
export function foldText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .toLowerCase();
}

/** The search terms: one phrase in quotes, or the separate words. */
export function searchTerms(query: string): { phrase: string | null; words: string[] } {
  const q = foldText(query).trim();
  const quoted = /^"(.+)"$/.exec(q);
  if (quoted) return { phrase: quoted[1].trim(), words: [] };
  const words = q.split(/[^a-z0-9']+/).filter((w) => w.length > 0);
  return { phrase: null, words };
}

/** Folded text for every verse, built once per translation. */
const folded = new WeakMap<BibleText, string[][][]>();
function foldedBooks(bible: BibleText): string[][][] {
  let f = folded.get(bible);
  if (!f) {
    f = bible.books.map((chapters) => chapters.map((verses) => verses.map(foldText)));
    folded.set(bible, f);
  }
  return f;
}

/**
 * Searches one translation. A query that reads as a reference returns it as `reference`; words or a quoted
 * phrase return matching verses in canonical order. Every word must appear (as a word start) for a match.
 */
export function searchBible(
  bible: BibleText,
  query: string,
  options: { scope?: SearchScope; bookId?: string; limit?: number } = {}
): SearchResult {
  const { scope = 'all', bookId, limit = 200 } = options;
  const parsed = parseReference(query);
  const reference = parsed && refExists(bible, parsed) ? parsed : null;
  const { phrase, words } = searchTerms(query);
  const hits: SearchHit[] = [];
  let total = 0;
  if (!phrase && words.length === 0) return { reference, hits, total };
  // A reference like "John 3:16" isn't also searched as the words "john 3 16".
  if (reference && !phrase) return { reference, hits, total };
  const patterns = phrase ? [] : words.map((w) => new RegExp(`(^|[^a-z0-9'])${escapeRegExp(w)}`));
  const f = foldedBooks(bible);
  for (const book of BOOKS) {
    if (scope === 'OT' || scope === 'NT') {
      if (book.testament !== scope) continue;
    } else if (scope === 'book' && book.id !== bookId) continue;
    const chapters = f[book.index];
    for (let c = 0; c < chapters.length; c++) {
      const verses = chapters[c];
      for (let v = 0; v < verses.length; v++) {
        const text = verses[v];
        if (!text) continue;
        const match = phrase ? text.includes(phrase) : patterns.every((p) => p.test(text));
        if (!match) continue;
        total++;
        if (hits.length < limit) hits.push({ ref: { bookId: book.id, chapter: c + 1, verse: v + 1 }, text: bible.books[book.index][c][v] });
      }
    }
  }
  return { reference, hits, total };
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface TextPart {
  text: string;
  match: boolean;
}

/**
 * Splits verse text into plain and matched parts for highlighting, trimmed to about `max` characters
 * around the first match with an ellipsis. Folding keeps string length for this text (quotes and case only),
 * so positions line up; accented letters are rare in these translations.
 */
export function highlightParts(text: string, query: string, max = 160): TextPart[] {
  const { phrase, words } = searchTerms(query);
  const needles = phrase ? [phrase] : words;
  const lower = foldText(text);
  const sameLength = lower.length === text.length;
  const ranges: [number, number][] = [];
  if (sameLength) {
    for (const n of needles) {
      if (!n) continue;
      let at = lower.indexOf(n);
      while (at >= 0) {
        ranges.push([at, at + n.length]);
        at = lower.indexOf(n, at + n.length);
      }
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([...r]);
  }
  let start = 0;
  let end = text.length;
  if (text.length > max) {
    const first = merged[0]?.[0] ?? 0;
    start = Math.max(0, first - Math.floor(max / 3));
    end = Math.min(text.length, start + max);
    // Start and end on word breaks.
    if (start > 0) start = text.indexOf(' ', start) + 1 || start;
    if (end < text.length) end = text.lastIndexOf(' ', end) > start ? text.lastIndexOf(' ', end) : end;
  }
  const parts: TextPart[] = [];
  if (start > 0) parts.push({ text: '…', match: false });
  let pos = start;
  for (const [a, b] of merged) {
    if (b <= start || a >= end) continue;
    const s = Math.max(a, start);
    const e = Math.min(b, end);
    if (s > pos) parts.push({ text: text.slice(pos, s), match: false });
    parts.push({ text: text.slice(s, e), match: true });
    pos = e;
  }
  if (pos < end) parts.push({ text: text.slice(pos, end), match: false });
  if (end < text.length) parts.push({ text: '…', match: false });
  return parts;
}

// ---------- Loading ----------

const loaded = new Map<TranslationId, Promise<BibleText>>();

/**
 * Loads a translation once per page (`<base>data/<id>.json`). The service worker keeps the file, so it
 * works offline after the first load. A failed load is forgotten, so the next call tries again.
 */
export function loadBible(id: TranslationId, base: string, fetcher: typeof fetch = fetch): Promise<BibleText> {
  let p = loaded.get(id);
  if (!p) {
    p = fetcher(`${base}data/${id}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<unknown>;
      })
      .then((raw) => {
        const bible = validateBible(raw, id);
        if (!bible) throw new Error('Bad Bible file');
        return bible;
      });
    p.catch(() => loaded.delete(id));
    loaded.set(id, p);
  }
  return p;
}

/** Matthew 6:9–13, the Lord's Prayer, shown as a quick reference at the bottom of Daily Bread. */
export const LORDS_PRAYER_REF: Ref = { bookId: 'MAT', chapter: 6, verse: 9, verseEnd: 13 };

/**
 * The Lord's Prayer from the loaded translation. Verse 9 begins with an introduction ("Pray like this:" in WEB,
 * "After this manner therefore pray ye:" in KJV) and WEB wraps the prayer in quotation marks, so the text is cut
 * to start at "Our Father" and any leftover closing quotation marks are removed from the end.
 */
export function lordsPrayerText(bible: BibleText): string {
  const text = verseText(bible, LORDS_PRAYER_REF);
  const start = text.indexOf('Our Father');
  if (start < 0) return '';
  return text
    .slice(start)
    .replace(/[\s'"\u2018\u2019\u201c\u201d]+$/u, '')
    .trim();
}
