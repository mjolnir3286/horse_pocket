/**
 * Open Library request URLs and response parsers. Pure TypeScript, so `node --test` can run it.
 * Only the public JSON APIs are used (no HTML, no key, no account). Requests are paced and cached in
 * client.ts. Docs: https://openlibrary.org/developers/api
 */
import { AUTHOR_KEY_RE, EDITION_KEY_RE, LIMITS, WORK_KEY_RE, cleanAuthors, cleanIsbn, cleanText, cleanYear, type Book, type BookFormat } from './books.ts';

/**
 * Open Library JSON lookups go through the Horse Pocket relay (#259), so Open Library sees the relay
 * instead of each user's address. Covers stay direct from COVERS_ORIGIN.
 */
export const RELAY_ORIGIN = 'https://relay.horsepocket.com';
export const OL_ORIGIN = `${RELAY_ORIGIN}/openlibrary`;
/** Open Library itself. Only the daily list refresh (not a user's device) reads it directly. */
export const OL_DIRECT_ORIGIN = 'https://openlibrary.org';
export const COVERS_ORIGIN = 'https://covers.openlibrary.org';

/** Only the fields Loft shows, to keep responses small. */
export const SEARCH_FIELDS = [
  'key',
  'title',
  'author_name',
  'author_key',
  'first_publish_year',
  'cover_i',
  'cover_edition_key',
  'isbn',
  'ebook_access',
  'format',
  'subject',
  'series_name',
  'last_modified_i',
].join(',');

export type SearchMode = 'all' | 'title' | 'author';

export const SEARCH_LIMIT = 30;

function searchParams(params: Record<string, string>): string {
  const p = new URLSearchParams({ ...params, fields: SEARCH_FIELDS });
  return `${OL_ORIGIN}/search.json?${p.toString()}`;
}

/** Book search. An ISBN typed in any mode is sent as `q=` (Open Library matches it there). */
export function searchUrl(mode: SearchMode, query: string, limit = SEARCH_LIMIT): string | null {
  const q = query.trim().slice(0, 200);
  if (!q) return null;
  if (cleanIsbn(q)) return searchParams({ q: cleanIsbn(q)!, limit: String(limit) });
  const key = mode === 'title' ? 'title' : mode === 'author' ? 'author' : 'q';
  return searchParams({ [key]: q, limit: String(limit) });
}

export function authorSearchUrl(query: string, limit = 8): string | null {
  const q = query.trim().slice(0, 200);
  if (!q) return null;
  return `${OL_ORIGIN}/search/authors.json?${new URLSearchParams({ q, limit: String(limit), fields: 'key,name,top_work,work_count,birth_date' })}`;
}

/** Weekly Popular list. Discover shows this period only. */
export function trendingUrl(limit = 24): string {
  return `${OL_ORIGIN}/trending/weekly.json?limit=${limit}`;
}

export function subjectSearchUrl(subject: string, limit = 12): string | null {
  const s = cleanText(subject, LIMITS.subject);
  if (!s) return null;
  return searchParams({ subject: s, limit: String(limit) });
}

/**
 * Recent and newly listed books. Open Library has no release calendar, so this is the newest first
 * publish years in a window around this year (the catalog also has bad future years such as 9981).
 */
export function recentBooksUrl(thisYear: number, limit = 40): string {
  return searchParams({ q: `first_publish_year:[${thisYear - 1} TO ${thisYear + 1}]`, sort: 'new', limit: String(limit) });
}

/** Newest works by up to 40 followed authors in one request. */
export function authorsWorksUrl(authorKeys: readonly string[], thisYear: number, limit = 100): string | null {
  const keys = authorKeys.filter((k) => AUTHOR_KEY_RE.test(k)).slice(0, 40);
  if (keys.length === 0) return null;
  return searchParams({
    q: `author_key:(${keys.join(' OR ')}) AND first_publish_year:[* TO ${thisYear + 1}]`,
    sort: 'new',
    limit: String(limit),
  });
}

/** Work record, used for the description in the detail sheet. */
export function workUrl(key: string): string | null {
  return WORK_KEY_RE.test(key) ? `${OL_ORIGIN}${key}.json` : null;
}

/**
 * Cover image by numeric cover id. Ids are used (not ISBN or edition lookups), as the Covers API asks.
 * The result is checked to be an https link on the covers host, so nothing else can become an img src.
 */
export function coverUrl(coverId: number | null, size: 'S' | 'M' | 'L' = 'M'): string | null {
  if (coverId === null || !Number.isInteger(coverId) || coverId <= 0) return null;
  try {
    const u = new URL(`${COVERS_ORIGIN}/b/id/${coverId}-${size}.jpg`);
    return u.protocol === 'https:' && u.origin === COVERS_ORIGIN ? u.href : null;
  } catch {
    return null;
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : []);

const AUDIO_RE = /\b(audio|audiobook|mp3|cassette|audible)\b/i;
const EBOOK_RE = /\b(e-?book|electronic|kindle|epub|digital)\b/i;
const PRINT_RE = /\b(paperback|hardcover|hardback|hard cover|board book|mass market|library binding|print|spiral|leather)\b/i;

/**
 * Formats from what Open Library lists: edition `format` strings (free text, so matched by word) and
 * `ebook_access` (an Internet Archive digital copy exists when it is public, borrowable, or printdisabled).
 * Books with no format data get no formats, so a format filter hides them instead of guessing.
 */
export function deriveFormats(format: unknown, ebookAccess: unknown): BookFormat[] {
  const list = strings(format).slice(0, 50);
  const out = new Set<BookFormat>();
  for (const f of list) {
    if (AUDIO_RE.test(f)) out.add('audio');
    else if (EBOOK_RE.test(f)) out.add('ebook');
    else if (PRINT_RE.test(f)) out.add('print');
  }
  if (ebookAccess === 'public' || ebookAccess === 'borrowable' || ebookAccess === 'printdisabled') out.add('ebook');
  return (['print', 'ebook', 'audio'] as const).filter((f) => out.has(f));
}

/** Open Library `last_modified_i`: Unix seconds of the work's last catalog change. Null when missing or not a positive integer. */
export function cleanLastModified(v: unknown): number | null {
  return typeof v === 'number' && Number.isInteger(v) && v > 0 && v < 1e12 ? v : null;
}

/** One search or trending doc to a Book. Returns null without a work key and title. */
export function parseDoc(doc: unknown): Book | null {
  if (!isRecord(doc)) return null;
  const key = typeof doc.key === 'string' && WORK_KEY_RE.test(doc.key) ? doc.key : null;
  const title = cleanText(doc.title, LIMITS.title);
  if (!key || !title) return null;
  const names = strings(doc.author_name);
  const keys = strings(doc.author_key);
  const authors = cleanAuthors(names.map((name, i) => ({ name, key: keys.length === names.length ? keys[i] : null })));
  const isbns = strings(doc.isbn);
  const isbn = cleanIsbn(isbns.find((i) => cleanIsbn(i)?.length === 13) ?? isbns.find((i) => cleanIsbn(i)) ?? null);
  const series = strings(doc.series_name)[0];
  return {
    key,
    title,
    authors,
    year: cleanYear(doc.first_publish_year),
    coverId: typeof doc.cover_i === 'number' && Number.isInteger(doc.cover_i) && doc.cover_i > 0 ? doc.cover_i : null,
    editionKey: typeof doc.cover_edition_key === 'string' && EDITION_KEY_RE.test(doc.cover_edition_key) ? doc.cover_edition_key : null,
    isbn,
    formats: deriveFormats(doc.format, doc.ebook_access),
    subjects: strings(doc.subject)
      .slice(0, LIMITS.subjects)
      .map((s) => cleanText(s, LIMITS.subject))
      .filter(Boolean),
    series: series ? cleanText(series, LIMITS.series) || null : null,
    lastModified: cleanLastModified(doc.last_modified_i),
  };
}

function parseDocs(list: unknown): Book[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: Book[] = [];
  for (const d of list.slice(0, 200)) {
    const b = parseDoc(d);
    if (!b || seen.has(b.key)) continue;
    seen.add(b.key);
    out.push(b);
  }
  return out;
}

/** `search.json` response. */
export function parseSearchResponse(json: unknown): Book[] {
  return isRecord(json) ? parseDocs(json.docs) : [];
}

/** `trending/{period}.json` response. */
export function parseTrendingResponse(json: unknown): Book[] {
  return isRecord(json) ? parseDocs(json.works) : [];
}

export interface AuthorHit {
  key: string;
  name: string;
  topWork: string | null;
  workCount: number | null;
  birthDate: string | null;
}

/** `search/authors.json` response. Keys there have no `/authors/` prefix. */
export function parseAuthorSearch(json: unknown): AuthorHit[] {
  if (!isRecord(json) || !Array.isArray(json.docs)) return [];
  const out: AuthorHit[] = [];
  for (const d of json.docs.slice(0, 50)) {
    if (!isRecord(d)) continue;
    const key = typeof d.key === 'string' ? d.key.replace(/^\/authors\//, '') : '';
    const name = cleanText(d.name, LIMITS.author);
    if (!AUTHOR_KEY_RE.test(key) || !name) continue;
    out.push({
      key,
      name,
      topWork: cleanText(d.top_work, LIMITS.title) || null,
      workCount: typeof d.work_count === 'number' && Number.isInteger(d.work_count) && d.work_count >= 0 ? d.work_count : null,
      birthDate: cleanText(d.birth_date, 40) || null,
    });
  }
  return out;
}

export interface WorkDetails {
  description: string | null;
  subjects: string[];
}

/** `/works/{id}.json`. The description is a string or `{ type, value }`. Markdown links are flattened to text. */
export function parseWork(json: unknown): WorkDetails {
  if (!isRecord(json)) return { description: null, subjects: [] };
  const raw = typeof json.description === 'string' ? json.description : isRecord(json.description) ? json.description.value : null;
  let description: string | null = null;
  if (typeof raw === 'string') {
    const text = raw
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/\r/g, '')
      .split(/\n-{3,}\n|\n\*{3,}\n/)[0]
      .trim()
      .slice(0, 1500);
    description = text || null;
  }
  return { description, subjects: strings(json.subjects).slice(0, LIMITS.subjects).map((s) => cleanText(s, LIMITS.subject)).filter(Boolean) };
}

/** "<title> by <authors>" for up to three authors. */
export function titleAndAuthor(book: Pick<Book, 'title' | 'authors'>): string {
  const names = book.authors.map((a) => a.name).slice(0, 3);
  return names.length ? `${book.title} by ${names.join(', ')}` : book.title;
}

/** Every author name, joined for the Copy author button. Empty when there is no name. */
export function authorNames(authors: readonly { name: string }[]): string {
  return authors
    .map((a) => a.name.trim())
    .filter(Boolean)
    .join(', ');
}

/**
 * Looks up one ISBN with the search API (`isbn=`), which answers 200 with no docs when there is no
 * match, so a miss is cached like a hit. Only a checked ISBN (see isbn.ts) is sent.
 */
export function isbnLookupUrl(isbn: string): string | null {
  const s = cleanIsbn(isbn);
  return s ? searchParams({ isbn: s, limit: '1' }) : null;
}

/** First match from an ISBN lookup, or null. */
export function parseIsbnLookup(json: unknown): Book | null {
  return parseSearchResponse(json)[0] ?? null;
}
