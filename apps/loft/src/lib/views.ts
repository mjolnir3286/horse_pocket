/**
 * Sort and filter for Loft's tabs, modeled on Couch's watchlistView.ts and adapted to books.
 * It lives in Loft for now and can move to packages/shared later. Choices are saved in VIEW_KEY.
 * Items with no usable date always sort last, and ties fall back to title.
 */
import { type Book, type BookFormat, type FollowedAuthor, type LibraryItem, type Shelf } from './books.ts';
import type { PopularPeriod, SearchMode } from './openLibrary.ts';

export interface SortOption<K extends string> {
  value: K;
  label: string;
  shortLabel: string;
}

export interface ChipOption<V extends string> {
  value: V;
  label: string;
}

export type ReadlistSort = 'added' | 'title' | 'author' | 'rating' | 'recentlyRead';
export type DiscoverSort = 'relevance' | 'title' | 'author' | 'yearNewest' | 'yearOldest';
export type UpcomingSort = 'soonest' | 'latest' | 'title' | 'author';
export type AuthorSort = 'nameAz' | 'nameZa' | 'lastRelease';
export type ShelfFilter = 'all' | Shelf;
export type FormatFilter = 'any' | BookFormat;
export type RatingFilter = 0 | 3 | 4 | 5;

export const READLIST_SORTS: ReadonlyArray<SortOption<ReadlistSort>> = [
  { value: 'added', label: 'Date added', shortLabel: 'Added' },
  { value: 'title', label: 'Title A–Z', shortLabel: 'Title' },
  { value: 'author', label: 'Author A–Z', shortLabel: 'Author' },
  { value: 'rating', label: 'Rating', shortLabel: 'Rating' },
  { value: 'recentlyRead', label: 'Recently read', shortLabel: 'Read' },
];

export const DISCOVER_SORTS: ReadonlyArray<SortOption<DiscoverSort>> = [
  { value: 'relevance', label: 'Relevance', shortLabel: 'Relevance' },
  { value: 'title', label: 'Title A–Z', shortLabel: 'Title' },
  { value: 'author', label: 'Author A–Z', shortLabel: 'Author' },
  { value: 'yearNewest', label: 'Year, newest', shortLabel: 'Newest' },
  { value: 'yearOldest', label: 'Year, oldest', shortLabel: 'Oldest' },
];

export const UPCOMING_SORTS: ReadonlyArray<SortOption<UpcomingSort>> = [
  { value: 'soonest', label: 'Soonest', shortLabel: 'Soonest' },
  { value: 'latest', label: 'Latest', shortLabel: 'Latest' },
  { value: 'title', label: 'Title A–Z', shortLabel: 'Title' },
  { value: 'author', label: 'Author A–Z', shortLabel: 'Author' },
];

export const AUTHOR_SORTS: ReadonlyArray<SortOption<AuthorSort>> = [
  { value: 'nameAz', label: 'Name A–Z', shortLabel: 'A–Z' },
  { value: 'nameZa', label: 'Name Z–A', shortLabel: 'Z–A' },
  { value: 'lastRelease', label: 'Last release', shortLabel: 'Last release' },
];

export const SHELF_FILTERS: ReadonlyArray<ChipOption<ShelfFilter>> = [
  { value: 'all', label: 'All' },
  { value: 'toRead', label: 'To Read' },
  { value: 'read', label: 'Read' },
];

export const FORMAT_FILTERS: ReadonlyArray<ChipOption<FormatFilter>> = [
  { value: 'any', label: 'Any format' },
  { value: 'print', label: 'Print' },
  { value: 'ebook', label: 'Ebook' },
  { value: 'audio', label: 'Audiobook' },
];

export const RATING_FILTERS: ReadonlyArray<{ value: RatingFilter; label: string }> = [
  { value: 0, label: 'Any rating' },
  { value: 3, label: '3+' },
  { value: 4, label: '4+' },
  { value: 5, label: '5' },
];

export const SEARCH_MODES: ReadonlyArray<ChipOption<SearchMode>> = [
  { value: 'all', label: 'All' },
  { value: 'title', label: 'Title' },
  { value: 'author', label: 'Author' },
];

export const POPULAR_PERIODS: ReadonlyArray<ChipOption<PopularPeriod>> = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];

export interface LoftView {
  readlist: { sort: ReadlistSort; shelf: ShelfFilter; minRating: RatingFilter; author: string; format: FormatFilter; hideRead: boolean };
  discover: { sort: DiscoverSort; mode: SearchMode; hideOnList: boolean; format: FormatFilter; period: PopularPeriod };
  upcoming: { sort: UpcomingSort; followedOnly: boolean; seriesOnly: boolean; hideOnList: boolean };
  authors: { sort: AuthorSort };
}

export const DEFAULT_VIEW: LoftView = {
  readlist: { sort: 'added', shelf: 'all', minRating: 0, author: '', format: 'any', hideRead: false },
  discover: { sort: 'relevance', mode: 'all', hideOnList: false, format: 'any', period: 'weekly' },
  upcoming: { sort: 'soonest', followedOnly: false, seriesOnly: false, hideOnList: false },
  authors: { sort: 'nameAz' },
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const pick = <V>(options: ReadonlyArray<{ value: V }>, v: unknown, fallback: V): V =>
  options.some((o) => o.value === v) ? (v as V) : fallback;
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);

/** Rebuilds the saved view from known values only. Anything unknown falls back to the default. */
export function sanitizeView(raw: unknown): LoftView {
  const r = isRecord(raw) ? raw : {};
  const rl = isRecord(r.readlist) ? r.readlist : {};
  const dc = isRecord(r.discover) ? r.discover : {};
  const up = isRecord(r.upcoming) ? r.upcoming : {};
  const au = isRecord(r.authors) ? r.authors : {};
  const d = DEFAULT_VIEW;
  return {
    readlist: {
      sort: pick(READLIST_SORTS, rl.sort, d.readlist.sort),
      shelf: pick(SHELF_FILTERS, rl.shelf, d.readlist.shelf),
      minRating: pick(RATING_FILTERS, rl.minRating, d.readlist.minRating),
      author: typeof rl.author === 'string' ? rl.author.slice(0, 200) : '',
      format: pick(FORMAT_FILTERS, rl.format, d.readlist.format),
      hideRead: bool(rl.hideRead, d.readlist.hideRead),
    },
    discover: {
      sort: pick(DISCOVER_SORTS, dc.sort, d.discover.sort),
      mode: pick(SEARCH_MODES, dc.mode, d.discover.mode),
      hideOnList: bool(dc.hideOnList, d.discover.hideOnList),
      format: pick(FORMAT_FILTERS, dc.format, d.discover.format),
      period: pick(POPULAR_PERIODS, dc.period, d.discover.period),
    },
    upcoming: {
      sort: pick(UPCOMING_SORTS, up.sort, d.upcoming.sort),
      followedOnly: bool(up.followedOnly, d.upcoming.followedOnly),
      seriesOnly: bool(up.seriesOnly, d.upcoming.seriesOnly),
      hideOnList: bool(up.hideOnList, d.upcoming.hideOnList),
    },
    authors: { sort: pick(AUTHOR_SORTS, au.sort, d.authors.sort) },
  };
}

/** For a select's onChange: accept a known key, otherwise keep the default. */
export function parseSort<K extends string>(options: ReadonlyArray<SortOption<K>>, value: unknown, fallback: K): K {
  return pick(options, value, fallback);
}

// ---- comparers ----

const collator = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' }) || a.localeCompare(b);

/** Ignore a leading "The", "A", or "An" when sorting titles. */
export function titleSortKey(title: string): string {
  return title.replace(/^(the|a|an)\s+/i, '').trim();
}

const byTitle = (a: Pick<Book, 'title'>, b: Pick<Book, 'title'>) => collator(titleSortKey(a.title), titleSortKey(b.title));

/** First author by surname (last word), so "Frank Herbert" sorts under H. Books with no author sort last. */
export function authorSortKey(book: Pick<Book, 'authors'>): string | null {
  const name = book.authors[0]?.name?.trim();
  if (!name) return null;
  const parts = name.split(/\s+/);
  const last = parts[parts.length - 1];
  return `${last} ${parts.slice(0, -1).join(' ')}`.trim();
}

const byAuthor = (a: Book, b: Book) => {
  const ka = authorSortKey(a);
  const kb = authorSortKey(b);
  if (ka === null && kb === null) return byTitle(a, b);
  if (ka === null) return 1;
  if (kb === null) return -1;
  return collator(ka, kb) || byTitle(a, b);
};

/** Missing values last, then `cmp`, then title. */
function nullsLast<T extends Pick<Book, 'title'>>(a: T, b: T, va: number | null, vb: number | null, desc: boolean): number {
  if (va === null && vb === null) return byTitle(a, b);
  if (va === null) return 1;
  if (vb === null) return -1;
  if (va !== vb) return desc ? vb - va : va - vb;
  return byTitle(a, b);
}

const ms = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const n = Date.parse(iso);
  return Number.isFinite(n) ? n : null;
};

export function compareReadlist(a: LibraryItem, b: LibraryItem, sort: ReadlistSort): number {
  switch (sort) {
    case 'title':
      return byTitle(a, b);
    case 'author':
      return byAuthor(a, b);
    case 'rating':
      return nullsLast(a, b, a.rating, b.rating, true);
    case 'recentlyRead':
      return nullsLast(a, b, a.shelf === 'read' ? ms(a.readAt) : null, b.shelf === 'read' ? ms(b.readAt) : null, true);
    case 'added':
    default:
      return nullsLast(a, b, ms(a.addedAt), ms(b.addedAt), true);
  }
}

function formatOk(book: Book, format: FormatFilter): boolean {
  return format === 'any' || book.formats.includes(format);
}

export function readlistAuthors(items: readonly LibraryItem[]): string[] {
  const names = new Set<string>();
  for (const b of items) for (const a of b.authors) names.add(a.name);
  return [...names].sort(collator);
}

export function applyReadlistView(items: readonly LibraryItem[], v: LoftView['readlist']): LibraryItem[] {
  return items
    .filter((b) => v.shelf === 'all' || b.shelf === v.shelf)
    .filter((b) => !(v.hideRead && b.shelf === 'read'))
    .filter((b) => v.minRating === 0 || (b.rating !== null && b.rating >= v.minRating))
    .filter((b) => !v.author || b.authors.some((a) => a.name === v.author))
    .filter((b) => formatOk(b, v.format))
    .sort((a, b) => compareReadlist(a, b, v.sort));
}

/** Discover keeps Open Library's relevance order unless another sort is chosen. */
export function applyDiscoverView(books: readonly Book[], v: LoftView['discover'], onList: ReadonlySet<string>): Book[] {
  const list = books.filter((b) => !(v.hideOnList && onList.has(b.key))).filter((b) => formatOk(b, v.format));
  if (v.sort === 'relevance') return list;
  return [...list].sort((a, b) => {
    switch (v.sort) {
      case 'title':
        return byTitle(a, b);
      case 'author':
        return byAuthor(a, b);
      case 'yearNewest':
        return nullsLast(a, b, a.year, b.year, true);
      case 'yearOldest':
      default:
        return nullsLast(a, b, a.year, b.year, false);
    }
  });
}

/**
 * Upcoming "Soonest": this year and later first (nearest first), then earlier years (newest first).
 * Open Library usually has only a year, so books in the same year sort by title.
 */
export function compareUpcoming(a: Book, b: Book, sort: UpcomingSort, thisYear: number): number {
  if (sort === 'title') return byTitle(a, b);
  if (sort === 'author') return byAuthor(a, b);
  if (sort === 'latest') return nullsLast(a, b, a.year, b.year, true);
  // soonest
  const rank = (y: number | null) => (y === null ? null : y >= thisYear ? y - thisYear : 1000 + (thisYear - y));
  return nullsLast(a, b, rank(a.year), rank(b.year), false);
}

export function applyUpcomingView(
  books: readonly Book[],
  v: LoftView['upcoming'],
  followed: ReadonlySet<string>,
  onList: ReadonlySet<string>,
  thisYear: number
): Book[] {
  return books
    .filter((b) => !v.followedOnly || b.authors.some((a) => a.key !== null && followed.has(a.key)))
    .filter((b) => !v.seriesOnly || b.series !== null)
    .filter((b) => !(v.hideOnList && onList.has(b.key)))
    .sort((a, b) => compareUpcoming(a, b, v.sort, thisYear));
}

// ---- Authors ----

export interface AuthorRow {
  follow: FollowedAuthor;
  latest: Book | null;
  isNew: boolean;
  onListCount: number;
}

/** Newest book per author from one combined search (already sorted newest first by Open Library). */
export function latestByAuthor(books: readonly Book[]): Map<string, Book> {
  const out = new Map<string, Book>();
  for (const b of books) {
    for (const a of b.authors) {
      if (!a.key) continue;
      const prev = out.get(a.key);
      if (!prev || (b.year !== null && (prev.year === null || b.year > prev.year))) out.set(a.key, b);
    }
  }
  return out;
}

/**
 * Builds the Authors rows. A release counts as new when it differs from the one last seen and is
 * from last year or later. The first check only records the latest (no badge), see `firstSeen`.
 */
export function buildAuthorRows(
  follows: readonly FollowedAuthor[],
  latest: ReadonlyMap<string, Book>,
  library: readonly LibraryItem[],
  thisYear: number
): AuthorRow[] {
  return follows.map((follow) => {
    const book = latest.get(follow.key) ?? null;
    const isNew =
      book !== null && follow.seenLatestKey !== null && book.key !== follow.seenLatestKey && book.year !== null && book.year >= thisYear - 1;
    const onListCount = library.filter((b) => b.authors.some((a) => a.key === follow.key)).length;
    return { follow, latest: book, isNew, onListCount };
  });
}

/** Records the current latest for authors never checked before, so following doesn't show a false badge. */
export function firstSeen(follows: readonly FollowedAuthor[], latest: ReadonlyMap<string, Book>): FollowedAuthor[] | null {
  let changed = false;
  const next = follows.map((f) => {
    const book = latest.get(f.key);
    if (f.seenLatestKey === null && book) {
      changed = true;
      return { ...f, seenLatestKey: book.key };
    }
    return f;
  });
  return changed ? next : null;
}

export function sortAuthorRows(rows: readonly AuthorRow[], sort: AuthorSort): AuthorRow[] {
  const byName = (a: AuthorRow, b: AuthorRow) => collator(a.follow.name, b.follow.name);
  const sorted = [...rows].sort((a, b) => {
    if (sort === 'nameZa') return byName(b, a);
    if (sort === 'lastRelease') {
      const ya = a.latest?.year ?? null;
      const yb = b.latest?.year ?? null;
      if (ya === null && yb === null) return byName(a, b);
      if (ya === null) return 1;
      if (yb === null) return -1;
      return yb - ya || byName(a, b);
    }
    return byName(a, b);
  });
  // New releases always show on top, keeping the chosen order within each group.
  return [...sorted.filter((r) => r.isNew), ...sorted.filter((r) => !r.isNew)];
}

