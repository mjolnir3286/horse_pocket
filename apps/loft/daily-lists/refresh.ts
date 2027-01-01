/**
 * Builds Loft's daily lists from two Open Library reads: recent books, and the weekly
 * popular list. A failed or empty read keeps that list from the
 * previous file. If nothing new was fetched, the caller leaves the file on disk alone
 * (the same idea as Couch keeping a source's last good leads when that fetch fails).
 */
import type { Book } from '../src/lib/books.ts';
import { OL_DIRECT_ORIGIN, OL_ORIGIN, parseSearchResponse, parseTrendingResponse, recentBooksUrl, trendingUrl } from '../src/lib/openLibrary.ts';

// The daily list script runs on GitHub's servers, not on a user's device, so it reads Open Library directly
// instead of through the relay that the app uses (#259).
const direct = (url: string) => OL_DIRECT_ORIGIN + url.slice(OL_ORIGIN.length);
import { LOFT_LISTS_ATTRIBUTION, type DailyList, type LoftListsFile } from '../src/lib/prebuilt.ts';

/** Same public contact as Couch's daily list script. No personal email. */
export const OL_USER_AGENT = 'HorsePocket/1.0 (+https://github.com/mjolnir3286/horse_pocket)';

/** Stay at or under Open Library's unidentified limit of one request per second. */
export const REQUEST_GAP_MS = 1100;

export const UPCOMING_LIMIT = 40;
export const POPULAR_LIMIT = 24;

export type ListKind = 'upcoming' | 'weekly';

export interface ListRequest {
  kind: ListKind;
  url: string;
}

export interface ListFetch {
  name: ListKind;
  url: string;
  /** `ok` replaced the list. `kept` held the previous books. `error` failed and there was nothing to keep. */
  status: 'ok' | 'kept' | 'error';
  bookCount: number;
}

export interface DailyListsFile extends LoftListsFile {
  fetches: ListFetch[];
}

export interface RefreshResult {
  /** Null means do not replace the file on disk. */
  file: DailyListsFile | null;
  requests: string[];
}

/** The only Open Library reads one daily run makes. Search, authors, and works are not included. */
export function listRequestPlan(year: number): ListRequest[] {
  return [
    { kind: 'upcoming', url: direct(recentBooksUrl(year, UPCOMING_LIMIT)) },
    { kind: 'weekly', url: direct(trendingUrl(POPULAR_LIMIT)) },
  ];
}

function emptyFile(nowIso: string): LoftListsFile {
  return {
    generatedAt: nowIso,
    attribution: { ...LOFT_LISTS_ATTRIBUTION },
    upcoming: null,
    popular: null,
  };
}

function cloneList(list: DailyList | null): DailyList | null {
  return list ? structuredClone(list) : null;
}

function cloneFile(previous: LoftListsFile | null, nowIso: string): LoftListsFile {
  if (!previous) return emptyFile(nowIso);
  return {
    generatedAt: previous.generatedAt,
    attribution: { ...LOFT_LISTS_ATTRIBUTION },
    upcoming: cloneList(previous.upcoming),
    popular: cloneList(previous.popular),
  };
}

function getSlot(file: LoftListsFile, kind: ListKind): DailyList | null {
  return kind === 'upcoming' ? file.upcoming : file.popular;
}

function setSlot(file: LoftListsFile, kind: ListKind, value: DailyList): void {
  if (kind === 'upcoming') file.upcoming = value;
  else file.popular = value;
}

function parseKind(kind: ListKind, json: unknown): Book[] {
  const parsed = kind === 'upcoming' ? parseSearchResponse(json) : parseTrendingResponse(json);
  // `lastModified` (#331) is only for author alerts; the daily file doesn't store it.
  const books = parsed.map((parsedBook) => {
    const book = { ...parsedBook };
    delete book.lastModified;
    return book;
  });
  const cap = kind === 'upcoming' ? UPCOMING_LIMIT : POPULAR_LIMIT;
  return books.slice(0, cap);
}

function keptOrError(previous: DailyList | null): 'kept' | 'error' {
  return previous && previous.books.length > 0 ? 'kept' : 'error';
}

/**
 * Fetches the four lists. `fetchJson` throws on HTTP errors. An empty parsed list is treated
 * as a failed read so a bad response cannot replace a good list with nothing.
 */
export async function refreshLists(opts: {
  now: Date;
  previous: LoftListsFile | null;
  fetchJson: (url: string) => Promise<unknown>;
  sleep?: (ms: number) => Promise<void>;
  gapMs?: number;
  year?: number;
}): Promise<RefreshResult> {
  const year = opts.year ?? opts.now.getUTCFullYear();
  const plan = listRequestPlan(year);
  const gap = opts.gapMs ?? REQUEST_GAP_MS;
  const file = cloneFile(opts.previous, opts.now.toISOString());
  const fetches: ListFetch[] = [];
  const requests: string[] = [];
  let updated = 0;
  const fetchedAt = opts.now.toISOString();

  for (let i = 0; i < plan.length; i++) {
    if (i > 0 && opts.sleep) await opts.sleep(gap);
    const req = plan[i];
    requests.push(req.url);
    const previousSlot = getSlot(file, req.kind);
    try {
      const json = await opts.fetchJson(req.url);
      const books = parseKind(req.kind, json);
      if (books.length === 0) {
        fetches.push({ name: req.kind, url: req.url, status: keptOrError(previousSlot), bookCount: previousSlot?.books.length ?? 0 });
        continue;
      }
      setSlot(file, req.kind, { fetchedAt, books });
      updated += 1;
      fetches.push({ name: req.kind, url: req.url, status: 'ok', bookCount: books.length });
    } catch {
      fetches.push({ name: req.kind, url: req.url, status: keptOrError(previousSlot), bookCount: previousSlot?.books.length ?? 0 });
    }
  }

  if (updated === 0) return { file: null, requests };
  return {
    file: {
      ...file,
      generatedAt: fetchedAt,
      attribution: { ...LOFT_LISTS_ATTRIBUTION },
      fetches,
    },
    requests,
  };
}
