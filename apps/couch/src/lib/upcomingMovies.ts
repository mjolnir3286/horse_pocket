import { RELAY_URL } from '../config/relay';
import type { UpcomingReleaseLead } from '../types/dailyLists';
import { cacheGet, cacheSet } from './cache';
import { leadSortDate } from './leadDate';

/** An upcoming US theatrical movie from TMDB, through the relay's /tmdb/upcoming-movies route (#173). */
export interface UpcomingMovie {
  id: number;
  title: string;
  /** YYYY-MM-DD US release date. */
  releaseDate: string;
  posterPath: string | null;
  overview: string;
  popularity: number;
}

export const UPCOMING_MOVIE_LIMIT = 15;
const UPCOMING_MOVIES_STORE = 'couch_tmdb_upcoming_movies_v1';
const UPCOMING_MOVIES_TTL_MS = 6 * 60 * 60 * 1000;

/** Today as YYYY-MM-DD in the device's time zone. */
export function localTodayIso(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return [y, m, d].join('-');
}

function isRealDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = new Date(iso + 'T12:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

/**
 * Turns the relay's TMDB discover body into movies for Upcoming: keeps entries with an id, a title, and a
 * real release date from today on, drops repeats, keeps TMDB's popularity order, and caps the list.
 */
export function normalizeUpcomingMovies(body: unknown, today = localTodayIso(), limit = UPCOMING_MOVIE_LIMIT): UpcomingMovie[] {
  const results = body && typeof body === 'object' ? (body as { results?: unknown }).results : null;
  if (!Array.isArray(results)) return [];
  const out: UpcomingMovie[] = [];
  const seen = new Set<number>();
  for (const raw of results) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    if (typeof r.id !== 'number' || !Number.isInteger(r.id) || r.id <= 0 || seen.has(r.id)) continue;
    if (r.adult === true) continue;
    const title = typeof r.title === 'string' ? r.title.trim() : '';
    if (!title) continue;
    const releaseDate = typeof r.release_date === 'string' ? r.release_date : '';
    if (!isRealDate(releaseDate) || releaseDate < today) continue;
    seen.add(r.id);
    out.push({
      id: r.id,
      title,
      releaseDate,
      posterPath: typeof r.poster_path === 'string' && r.poster_path.startsWith('/') ? r.poster_path : null,
      overview: typeof r.overview === 'string' ? r.overview : '',
      popularity: typeof r.popularity === 'number' && Number.isFinite(r.popularity) ? r.popularity : 0,
    });
  }
  return out
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, limit);
}

/** Re-checks saved movies, so a list cached yesterday doesn't keep movies that have since opened. */
export function freshUpcomingMovies(movies: UpcomingMovie[], today = localTodayIso()): UpcomingMovie[] {
  return movies.filter((m) => m.releaseDate >= today);
}

/**
 * Upcoming movies from the relay, cached on the device for 6 hours. Never throws: when the relay is
 * offline, unavailable, or doesn't have the route yet, it returns an empty list.
 */
export async function getUpcomingMovies(): Promise<UpcomingMovie[]> {
  const cached = cacheGet<UpcomingMovie[]>('local', UPCOMING_MOVIES_STORE, 'us');
  if (Array.isArray(cached)) return freshUpcomingMovies(cached);
  try {
    const res = await fetch(RELAY_URL + '/tmdb/upcoming-movies');
    if (!res.ok) return [];
    const movies = normalizeUpcomingMovies(await res.json());
    cacheSet('local', UPCOMING_MOVIES_STORE, 'us', movies, UPCOMING_MOVIES_TTL_MS);
    return movies;
  } catch {
    return [];
  }
}

export type UpcomingItem = { kind: 'lead'; lead: UpcomingReleaseLead } | { kind: 'movie'; movie: UpcomingMovie };

export type UpcomingSort = 'date-soonest' | 'date-latest' | 'title-az' | 'provider-az' | 'confidence';

export function upcomingItemTitle(item: UpcomingItem): string {
  return item.kind === 'lead' ? item.lead.showTitle : item.movie.title;
}

function itemDate(item: UpcomingItem, now: Date): string | null {
  return item.kind === 'lead' ? leadSortDate(item.lead, now) : item.movie.releaseDate;
}

/**
 * Orders TV leads and movies together. Date sorts put movies by release date among the episodes, undated
 * last either way. Title A–Z mixes both. Platform and confidence sorts only order TV leads, so movies
 * follow them, by release date.
 */
export function sortUpcomingItems(items: UpcomingItem[], sortKey: UpcomingSort, now = new Date()): UpcomingItem[] {
  const byTitle = (a: UpcomingItem, b: UpcomingItem) =>
    upcomingItemTitle(a).localeCompare(upcomingItemTitle(b), undefined, { sensitivity: 'base' });
  const byDate = (a: UpcomingItem, b: UpcomingItem, latestFirst: boolean) => {
    const ad = itemDate(a, now);
    const bd = itemDate(b, now);
    if (!ad && !bd) return 0;
    if (!ad) return 1;
    if (!bd) return -1;
    const cmp = ad.localeCompare(bd);
    if (cmp !== 0) return latestFirst ? -cmp : cmp;
    if (a.kind === 'lead' && b.kind === 'lead') {
      const ac = a.lead.confirmationStatus === 'confirmed' ? 0 : 1;
      const bc = b.lead.confirmationStatus === 'confirmed' ? 0 : 1;
      return ac - bc;
    }
    return 0;
  };
  const sorted = [...items];
  if (sortKey === 'title-az') {
    sorted.sort(byTitle);
  } else if (sortKey === 'provider-az' || sortKey === 'confidence') {
    const leads = sorted.filter((i) => i.kind === 'lead');
    const movies = sorted.filter((i) => i.kind === 'movie');
    leads.sort((a, b) => {
      const la = (a as { lead: UpcomingReleaseLead }).lead;
      const lb = (b as { lead: UpcomingReleaseLead }).lead;
      if (sortKey === 'confidence') {
        const byScore = lb.confidenceScore - la.confidenceScore;
        if (byScore !== 0) return byScore;
        return byTitle(a, b);
      }
      const byName = la.platformName.localeCompare(lb.platformName, undefined, { sensitivity: 'base' });
      return byName !== 0 ? byName : byTitle(a, b);
    });
    movies.sort((a, b) => byDate(a, b, false));
    return [...leads, ...movies];
  } else {
    sorted.sort((a, b) => byDate(a, b, sortKey === 'date-latest'));
  }
  return sorted;
}

/** Upcoming All / Shows / Movies filter (#371), the same values and labels as Watchlist's type filter. */
export type UpcomingTypeFilter = 'all' | 'tv' | 'movie';

export const UPCOMING_TYPE_FILTERS: ReadonlyArray<{ value: UpcomingTypeFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'tv', label: 'Shows' },
  { value: 'movie', label: 'Movies' },
];

/** Shows keeps TVmaze episodes, Movies keeps TMDB movies, All keeps both. Order is unchanged. */
export function filterUpcomingByType<T extends UpcomingItem>(items: T[], typeFilter: UpcomingTypeFilter): T[] {
  if (typeFilter === 'tv') return items.filter((item) => item.kind === 'lead');
  if (typeFilter === 'movie') return items.filter((item) => item.kind === 'movie');
  return items;
}
