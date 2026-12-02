/**
 * Sort and filter for Loft's tabs, modeled on Couch's watchlistView.ts and adapted to books and authors.
 * Each tab builds a `ListQuery` for `applyListQuery` from `@hp/shared` 0.4.0: filters first, then the
 * header search (as you type, on the device), then the sort. Choices are saved in VIEW_KEY.
 * Items with no usable date always sort last, and ties fall back to title.
 * Only type imports from `@hp/shared` here, so `node --test` can run this file.
 */
import type { ChipOption, ListQuery, SortOption } from '@hp/shared';
import { type Book, type FollowedAuthor, type LibraryItem } from './books.ts';
import type { SearchMode } from './openLibrary.ts';

export type { ChipOption, SortOption };

export type ReadlistSort = 'added' | 'title' | 'author' | 'yearNewest' | 'yearOldest' | 'rating' | 'recentlyFinished';
export type ReadlistFilter = 'all' | 'followed' | 'rated';
export type DiscoverSort = 'relevance' | 'title' | 'author' | 'yearNewest' | 'yearOldest';
export type UpcomingSort = 'soonest' | 'latest' | 'title' | 'author';
export type UpcomingFilter = 'all' | 'followed' | 'series';
export type AuthorSort = 'nameAz' | 'nameZa' | 'lastRelease';

export const READLIST_SORTS: ReadonlyArray<SortOption<ReadlistSort>> = [
  { value: 'added', label: 'Recently added', shortLabel: 'Recent' },
  { value: 'title', label: 'Title A–Z', shortLabel: 'Title A–Z' },
  { value: 'author', label: 'Author A–Z', shortLabel: 'Author' },
  { value: 'yearNewest', label: 'Newest to oldest', shortLabel: 'Newest' },
  { value: 'yearOldest', label: 'Oldest to newest', shortLabel: 'Oldest' },
  { value: 'rating', label: 'Your rating', shortLabel: 'Rating' },
  { value: 'recentlyFinished', label: 'Recently finished', shortLabel: 'Finished' },
];

/** Readlist chips, in the slot where Couch's Watchlist has All / Shows / Movies. */
export const READLIST_FILTERS: ReadonlyArray<ChipOption<ReadlistFilter>> = [
  { value: 'all', label: 'All' },
  { value: 'followed', label: 'Followed authors' },
  { value: 'rated', label: 'Rated' },
];

export const DISCOVER_SORTS: ReadonlyArray<SortOption<DiscoverSort>> = [
  { value: 'relevance', label: 'Best match', shortLabel: 'Best' },
  { value: 'title', label: 'Title A–Z', shortLabel: 'Title A–Z' },
  { value: 'author', label: 'Author A–Z', shortLabel: 'Author' },
  { value: 'yearNewest', label: 'Newest to oldest', shortLabel: 'Newest' },
  { value: 'yearOldest', label: 'Oldest to newest', shortLabel: 'Oldest' },
];

export const UPCOMING_SORTS: ReadonlyArray<SortOption<UpcomingSort>> = [
  { value: 'soonest', label: 'Soonest', shortLabel: 'Soonest' },
  { value: 'latest', label: 'Latest', shortLabel: 'Latest' },
  { value: 'title', label: 'Title A–Z', shortLabel: 'Title A–Z' },
  { value: 'author', label: 'Author A–Z', shortLabel: 'Author' },
];

export const UPCOMING_FILTERS: ReadonlyArray<ChipOption<UpcomingFilter>> = [
  { value: 'all', label: 'All' },
  { value: 'followed', label: 'Followed authors' },
  { value: 'series', label: 'Series' },
];

export const AUTHOR_SORTS: ReadonlyArray<SortOption<AuthorSort>> = [
  { value: 'nameAz', label: 'Name A–Z', shortLabel: 'A–Z' },
  { value: 'nameZa', label: 'Name Z–A', shortLabel: 'Z–A' },
  { value: 'lastRelease', label: 'Last release', shortLabel: 'Last release' },
];

/** Discover's chips choose what an online search looks in. */
export const SEARCH_MODES: ReadonlyArray<ChipOption<SearchMode>> = [
  { value: 'all', label: 'All' },
  { value: 'title', label: 'Title' },
  { value: 'author', label: 'Author' },
];

export interface LoftView {
  readlist: { sort: ReadlistSort; filter: ReadlistFilter };
  discover: { sort: DiscoverSort; mode: SearchMode };
  upcoming: { sort: UpcomingSort; filter: UpcomingFilter; readlistOnly: boolean };
  authors: { sort: AuthorSort };
  /** The Finished eye, shared by Readlist, Discover, and Upcoming like Couch's Hide watched. On by default. */
  hideFinished: boolean;
}

export const DEFAULT_VIEW: LoftView = {
  readlist: { sort: 'added', filter: 'all' },
  discover: { sort: 'relevance', mode: 'all' },
  upcoming: { sort: 'soonest', filter: 'all', readlistOnly: false },
  authors: { sort: 'nameAz' },
  hideFinished: true,
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const pick = <V>(options: ReadonlyArray<{ value: V }>, v: unknown, fallback: V): V =>
  options.some((o) => o.value === v) ? (v as V) : fallback;
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);

/**
 * Rebuilds the saved view from known values only. Anything unknown falls back to the default.
 * Saved views from Loft 0.2 (shelf chips, Hide read, Followed only, Series only) are mapped to the new
 * controls: the Read shelf chip shows Finished books, To Read or Hide read hides them, a minimum rating
 * becomes Rated, and Followed only or Series only becomes that Upcoming chip.
 */
export function sanitizeView(raw: unknown): LoftView {
  const r = isRecord(raw) ? raw : {};
  const rl = isRecord(r.readlist) ? r.readlist : {};
  const dc = isRecord(r.discover) ? r.discover : {};
  const up = isRecord(r.upcoming) ? r.upcoming : {};
  const au = isRecord(r.authors) ? r.authors : {};
  const d = DEFAULT_VIEW;
  const legacyHide = rl.shelf === 'read' ? false : rl.shelf === 'toRead' || rl.hideRead === true ? true : d.hideFinished;
  const legacyReadlistFilter: ReadlistFilter = typeof rl.minRating === 'number' && rl.minRating > 0 ? 'rated' : d.readlist.filter;
  const legacyUpcomingFilter: UpcomingFilter = up.followedOnly === true ? 'followed' : up.seriesOnly === true ? 'series' : d.upcoming.filter;
  return {
    readlist: {
      sort: pick(READLIST_SORTS, rl.sort === 'recentlyRead' ? 'recentlyFinished' : rl.sort, d.readlist.sort),
      filter: pick(READLIST_FILTERS, rl.filter, legacyReadlistFilter),
    },
    discover: {
      sort: pick(DISCOVER_SORTS, dc.sort, d.discover.sort),
      mode: pick(SEARCH_MODES, dc.mode, d.discover.mode),
    },
    upcoming: {
      sort: pick(UPCOMING_SORTS, up.sort, d.upcoming.sort),
      filter: pick(UPCOMING_FILTERS, up.filter, legacyUpcomingFilter),
      readlistOnly: bool(up.readlistOnly, d.upcoming.readlistOnly),
    },
    authors: { sort: pick(AUTHOR_SORTS, au.sort, d.authors.sort) },
    hideFinished: bool(r.hideFinished, legacyHide),
  };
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

/** What the header search matches on book lists: the title and every author name. */
export const bookText = (b: Book): string[] => [b.title, ...b.authors.map((a) => a.name)];

const byAuthorFollowed = (followed: ReadonlySet<string>) => (b: Book) => b.authors.some((a) => a.key !== null && followed.has(a.key));

export function compareReadlist(a: LibraryItem, b: LibraryItem, sort: ReadlistSort): number {
  switch (sort) {
    case 'title':
      return byTitle(a, b);
    case 'author':
      return byAuthor(a, b);
    case 'yearNewest':
      return nullsLast(a, b, a.year, b.year, true);
    case 'yearOldest':
      return nullsLast(a, b, a.year, b.year, false);
    case 'rating':
      return nullsLast(a, b, a.rating, b.rating, true);
    case 'recentlyFinished':
      return nullsLast(a, b, a.finished ? ms(a.readAt) : null, b.finished ? ms(b.readAt) : null, true);
    case 'added':
    default:
      return nullsLast(a, b, ms(a.addedAt), ms(b.addedAt), true);
  }
}

/** Readlist: chip filter, then Hide finished, then the header search, then the sort. */
export function readlistQuery(
  v: LoftView['readlist'],
  hideFinished: boolean,
  followed: ReadonlySet<string>,
  query: string
): ListQuery<LibraryItem> {
  const filters: ((b: LibraryItem) => boolean)[] = [];
  if (v.filter === 'followed') filters.push(byAuthorFollowed(followed));
  if (v.filter === 'rated') filters.push((b) => b.rating !== null);
  if (hideFinished) filters.push((b) => !b.finished);
  return { query, textOf: bookText, filters, compare: (a, b) => compareReadlist(a, b, v.sort) };
}

/** Discover results keep Open Library's order unless another sort is chosen. Hide finished applies. */
export function discoverQuery(v: LoftView['discover'], hideFinished: boolean, finished: ReadonlySet<string>): ListQuery<Book> {
  const filters = hideFinished ? [(b: Book) => !finished.has(b.key)] : [];
  if (v.sort === 'relevance') return { filters };
  const compare = (a: Book, b: Book) => {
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
  };
  return { filters, compare };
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

/** Upcoming: chip filter, Readlist only, Hide finished, then the header search, then the sort. */
export function upcomingQuery(
  v: LoftView['upcoming'],
  hideFinished: boolean,
  sets: { followed: ReadonlySet<string>; onList: ReadonlySet<string>; finished: ReadonlySet<string> },
  query: string,
  thisYear: number
): ListQuery<Book> {
  const filters: ((b: Book) => boolean)[] = [];
  if (v.filter === 'followed') filters.push(byAuthorFollowed(sets.followed));
  if (v.filter === 'series') filters.push((b) => b.series !== null);
  if (v.readlistOnly) filters.push((b) => sets.onList.has(b.key));
  if (hideFinished) filters.push((b) => !sets.finished.has(b.key));
  return { query, textOf: bookText, filters, compare: (a, b) => compareUpcoming(a, b, v.sort, thisYear) };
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

/** The Authors tab's header search matches the author's name and their latest title. */
export const authorRowText = (r: AuthorRow): (string | null)[] => [r.follow.name, r.latest?.title ?? null];

