/**
 * Couch's saved data as it goes into a backup, and the checks on the way back in. The shared
 * `@hp/shared` code handles the file format, the size cap, unsafe keys, and the app check; this
 * rebuilds everything from known fields and runs URLs through safeHttpUrl. Follows, alerts, watched
 * marks, and lead names go back through persist.ts (IndexedDB); the small settings go to localStorage.
 * No React or `@hp/shared` runtime imports, so the tests can run it in Node.
 */
import { LAST_CHECK_KEY, type FollowedTitle } from './follows';
import type { NewEpisodeAlert, PlatformId } from '../types/streaming';
import { normalizeAlertsRange, type AlertsRange } from '../../../../packages/shared/published/0.21.0/src/core/alertsRange.ts';
import { sanitizeDeletedAlertIds as sanitizeIds } from '../../../../packages/shared/published/0.21.0/src/core/alertsMerge.ts';
import { HIDE_WATCHED_KEY, sanitizeWatched, UNSAFE_KEYS, type WatchedStore } from './watched';
import { safeHttpUrl } from '../lib/safeUrl';
import type { TvmazeEpisode } from './tvmaze';
import { isPlatformId } from '../data/platforms';
import { sanitizeMyServices, saveMyServices } from './myServices';
import {
  isIsoDate,
  isWatchlistSortKey,
  isWatchlistTypeFilter,
  readWatchlistView,
  writeWatchlistView,
  type WatchlistSortKey,
  type WatchlistTypeFilter,
} from '../lib/watchlistView';

export type StatusFilter = 'all' | 'confirmed' | 'unconfirmed' | 'followed';
export type SortKey = 'date-soonest' | 'date-latest' | 'provider-az' | 'title-az' | 'confidence';
/**
 * Saved Upcoming platform filter. [] = default (My services when any are checked, else All),
 * ['all'] = All chosen explicitly, ['none'] = None, otherwise a custom pick.
 * Older saves used [] for All; with no My services that still means All.
 */
export type PlatformFilterId = PlatformId | 'unknown' | 'none' | 'all';
export type DiscoverTypeFilter = 'all' | 'movie' | 'tv';

export const WATCHLIST_ONLY_STORAGE_KEY = 'couch_watchlist_only_v1';
export const PLATFORM_STORAGE_KEY = 'horse_pocket_upcoming_platforms_v1';
export const SORT_STORAGE_KEY = 'horse_pocket_upcoming_sort_v1';
export const WELCOME_DISMISSED_KEY = 'horse_pocket_welcome_dismissed_v1';

export const SORT_OPTIONS: Array<{ value: SortKey; label: string; shortLabel: string }> = [
  { value: 'date-soonest', label: 'Date: soonest first', shortLabel: 'Soonest' },
  { value: 'date-latest', label: 'Date: latest first', shortLabel: 'Latest' },
  { value: 'provider-az', label: 'Platform A–Z', shortLabel: 'Platform' },
  { value: 'title-az', label: 'Title A–Z', shortLabel: 'Title' },
  { value: 'confidence', label: 'Confidence', shortLabel: 'Confidence' },
];

export const isStatusFilter = (value: unknown): value is StatusFilter =>
  value === 'all' || value === 'confirmed' || value === 'unconfirmed' || value === 'followed';

export const isSortKey = (value: unknown): value is SortKey =>
  SORT_OPTIONS.some((option) => option.value === value);

export const isPlatformFilterList = (value: unknown): value is PlatformFilterId[] =>
  Array.isArray(value) && value.every((id) => id === 'none' || id === 'unknown' || id === 'all' || isPlatformId(id));

/** Older backups could hold ids Couch no longer lists; drop those instead of rejecting the file. */
export function sanitizePlatformFilterList(value: unknown): PlatformFilterId[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter((id): id is PlatformFilterId => id === 'none' || id === 'unknown' || id === 'all' || isPlatformId(id));
}

const isDiscoverTypeFilter = (value: unknown): value is DiscoverTypeFilter =>
  value === 'all' || value === 'movie' || value === 'tv';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * True if any object key at any depth is `__proto__`, `constructor`, or `prototype`. The shared
 * reader already refuses such files; this keeps readCouchData safe when it is called on its own.
 */
function hasUnsafeKeys(value: unknown): boolean {
  const stack: unknown[] = [value];
  let visited = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (typeof current !== 'object' || current === null) continue;
    if (++visited > 1_000_000) return true;
    for (const [key, child] of Object.entries(current)) {
      if (!Array.isArray(current) && UNSAFE_KEYS.has(key)) return true;
      stack.push(child);
    }
  }
  return false;
}

export function readStorage<T>(key: string, fallback: T, validate: (value: unknown) => value is T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    return validate(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function writeStorage(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota / private-mode failures
  }
}

export function readWatchlistOnly(): boolean {
  return readStorage(WATCHLIST_ONLY_STORAGE_KEY, false, (value): value is boolean => value === true || value === false);
}

export function writeWatchlistOnly(value: boolean) {
  writeStorage(WATCHLIST_ONLY_STORAGE_KEY, value);
}

/** Couch's own data version, written into backups. Bump it when the shape changes. */
export const DATA_VERSION = 1;

/** Couch's section of a backup file. */
export interface CouchData {
  watchlist: {
    follows: FollowedTitle[];
    followedLeadNames: string[];
    alerts: NewEpisodeAlert[];
    lastCheckedAt: string | null;
  };
  watched: Record<string, unknown>;
  settings: {
    welcomeDismissed: boolean;
    /** Alerts range (#330). Missing in older backups: the default. */
    alertsRange?: AlertsRange;
    /** Deleted alert IDs (#330). Missing in older backups: none. */
    deletedAlertIds?: string[];
    discoverTypeFilter: DiscoverTypeFilter;
    hideWatched: boolean;
    /** Platforms-tab "My services". */
    myServices: PlatformId[];
  };
  filters: {
    watchlistOnly: boolean;
    upcomingStatus: StatusFilter;
    upcomingPlatforms: PlatformFilterId[];
    upcomingSort: SortKey;
    watchlistSort?: WatchlistSortKey;
    watchlistType?: WatchlistTypeFilter;
  };
}

export interface CouchExportInput {
  follows: FollowedTitle[];
  followedLeadNames: string[];
  alerts: NewEpisodeAlert[];
  lastCheckedAt: string | null;
  watched: WatchedStore;
  welcomeDismissed: boolean;
  alertsRange: AlertsRange;
  deletedAlertIds: string[];
  discoverTypeFilter: DiscoverTypeFilter;
  hideWatched: boolean;
  myServices: PlatformId[];
}

export function buildCouchData(input: CouchExportInput): CouchData {
  const watchlistView = readWatchlistView();
  const watchlistOnly = readWatchlistOnly();
  return {
    watchlist: {
      follows: input.follows,
      followedLeadNames: input.followedLeadNames,
      alerts: input.alerts,
      lastCheckedAt: input.lastCheckedAt,
    },
    watched: input.watched,
    settings: {
      welcomeDismissed: input.welcomeDismissed,
      alertsRange: input.alertsRange,
      deletedAlertIds: input.deletedAlertIds,
      discoverTypeFilter: input.discoverTypeFilter,
      hideWatched: input.hideWatched,
      myServices: sanitizeMyServices(input.myServices),
    },
    filters: {
      watchlistOnly,
      upcomingStatus: watchlistOnly ? 'followed' : 'all',
      upcomingPlatforms: readStorage(PLATFORM_STORAGE_KEY, [] as PlatformFilterId[], isPlatformFilterList),
      upcomingSort: readStorage(SORT_STORAGE_KEY, 'date-soonest' as SortKey, isSortKey),
      watchlistSort: watchlistView.sort,
      watchlistType: watchlistView.typeFilter,
    },
  };
}

function isValidFollow(item: unknown): item is FollowedTitle {
  if (!isPlainObject(item)) return false;
  return (
    typeof item.key === 'string' &&
    item.key.length > 0 &&
    !UNSAFE_KEYS.has(item.key) &&
    (item.mediaType === 'movie' || item.mediaType === 'tv') &&
    typeof item.title === 'string' &&
    typeof item.followedAt === 'string' &&
    (item.tmdbId === null || typeof item.tmdbId === 'number') &&
    (item.tvmazeId === null || typeof item.tvmazeId === 'number')
  );
}

/** Rebuilds one saved follow from known fields, or null when it has no usable key or title. */
export function cleanFollow(raw: unknown): FollowedTitle | null {
  if (!isPlainObject(raw) || typeof raw.key !== 'string' || raw.key.length === 0 || UNSAFE_KEYS.has(raw.key)) return null;
  if (typeof raw.title !== 'string') return null;
  const mediaType = raw.mediaType === 'movie' || raw.mediaType === 'tv' ? raw.mediaType : raw.key.startsWith('movie') ? 'movie' : 'tv';
  return rebuildFollow({
    ...raw,
    mediaType,
    tmdbId: num(raw.tmdbId),
    tvmazeId: num(raw.tvmazeId),
    followedAt: str(raw.followedAt, 40) ?? new Date(0).toISOString(),
  } as unknown as FollowedTitle);
}

const MAX_FOLLOWS = 2000;
const MAX_LEAD_NAMES = 1000;
const str = (v: unknown, max = 300): string | null => (typeof v === 'string' && v.length <= max ? v : null);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function rebuildEpisode(v: unknown): TvmazeEpisode | null {
  if (!isPlainObject(v) || num(v.id) === null || num(v.season) === null) return null;
  return {
    id: v.id as number,
    season: v.season as number,
    number: num(v.number),
    name: str(v.name) ?? 'Episode',
    airdate: str(v.airdate, 40),
    airstamp: str(v.airstamp, 40),
  };
}

/** A fresh FollowedTitle with only known fields; drops lastStatus if its link isn't a plain http(s) URL. */
function rebuildFollow(f: FollowedTitle): FollowedTitle {
  const raw = f as unknown as Record<string, unknown>;
  const out: FollowedTitle = {
    key: f.key.slice(0, 200),
    mediaType: f.mediaType,
    tmdbId: f.tmdbId,
    tvmazeId: f.tvmazeId,
    title: f.title.slice(0, 500),
    year: str(raw.year, 10),
    posterPath: str(raw.posterPath),
    followedAt: f.followedAt.slice(0, 40),
    lastNotifiedEpisodeId: num(raw.lastNotifiedEpisodeId),
    lastNotifiedAirstamp: str(raw.lastNotifiedAirstamp, 40),
  };
  if (isIsoDate(raw.releaseDate)) out.releaseDate = raw.releaseDate;
  const ls = raw.lastStatus;
  const url = isPlainObject(ls) ? safeHttpUrl(ls.tvmazeUrl) : null;
  if (isPlainObject(ls) && url && typeof ls.checkedAt === 'string') {
    out.lastStatus = {
      checkedAt: ls.checkedAt.slice(0, 40),
      network: str(ls.network),
      showStatus: str(ls.showStatus, 60) ?? 'Unknown',
      tvmazeUrl: url,
      previous: rebuildEpisode(ls.previous),
      next: rebuildEpisode(ls.next),
    };
  }
  if (raw.untracked === true) out.untracked = true;
  return out;
}

function rebuildAlert(a: NewEpisodeAlert): NewEpisodeAlert {
  const raw = a as unknown as Record<string, unknown>;
  return {
    id: a.id.slice(0, 200),
    followKey: a.followKey.slice(0, 200),
    showTitle: a.showTitle.slice(0, 500),
    season: a.season,
    episode: a.episode,
    episodeTitle: str(raw.episodeTitle, 500) ?? '',
    airdate: str(raw.airdate, 40),
    network: str(raw.network),
    detectedAt: str(raw.detectedAt, 40) ?? new Date().toISOString(),
    ...(raw.read === true ? { read: true } : {}),
  };
}

/** Rebuilds one saved alert from known fields, or null when it is malformed. */
export function cleanAlert(raw: unknown): NewEpisodeAlert | null {
  return isValidAlert(raw) ? rebuildAlert(raw) : null;
}

function isValidAlert(item: unknown): item is NewEpisodeAlert {
  if (!isPlainObject(item)) return false;
  return (
    typeof item.id === 'string' &&
    typeof item.followKey === 'string' &&
    typeof item.showTitle === 'string' &&
    typeof item.season === 'number' &&
    typeof item.episode === 'number'
  );
}

/**
 * Checks and rebuilds Couch's backup data (the `apps.couch.data` section). Untrusted input:
 * only known fields are kept.
 */
export function readCouchData(parsed: unknown): { ok: true; data: CouchData } | { ok: false; error: string } {
  const friendly = 'Could not import file. Make sure it is a valid Couch backup (.json).';
  if (!isPlainObject(parsed) || hasUnsafeKeys(parsed)) {
    return { ok: false, error: friendly };
  }

  const wl = parsed.watchlist;
  const settings = parsed.settings;
  const filters = parsed.filters;
  if (!isPlainObject(wl) || !isPlainObject(settings) || !isPlainObject(filters)) {
    return { ok: false, error: friendly };
  }

  if (!Array.isArray(wl.follows) || wl.follows.length > MAX_FOLLOWS || !wl.follows.every(isValidFollow)) {
    return { ok: false, error: friendly };
  }
  if (
    !Array.isArray(wl.followedLeadNames) ||
    wl.followedLeadNames.length > MAX_LEAD_NAMES ||
    !wl.followedLeadNames.every((s) => typeof s === 'string' && s.length <= 500)
  ) {
    return { ok: false, error: friendly };
  }
  if (!Array.isArray(wl.alerts) || wl.alerts.length > 1000 || !wl.alerts.every(isValidAlert)) {
    return { ok: false, error: friendly };
  }
  if (wl.lastCheckedAt !== null && wl.lastCheckedAt !== undefined && typeof wl.lastCheckedAt !== 'string') {
    return { ok: false, error: friendly };
  }

  if (typeof settings.welcomeDismissed !== 'boolean') {
    return { ok: false, error: friendly };
  }
  const discoverTypeFilter = isDiscoverTypeFilter(settings.discoverTypeFilter)
    ? settings.discoverTypeFilter
    : 'all';

  const watchlistOnly = typeof filters.watchlistOnly === 'boolean' ? filters.watchlistOnly : null;
  const upcomingPlatforms = sanitizePlatformFilterList(filters.upcomingPlatforms);
  if (watchlistOnly === null || upcomingPlatforms === null || !isSortKey(filters.upcomingSort)) {
    return { ok: false, error: friendly };
  }
  const upcomingStatus: StatusFilter = watchlistOnly ? 'followed' : 'all';
  const watchlistSort: WatchlistSortKey = isWatchlistSortKey(filters.watchlistSort) ? filters.watchlistSort : 'recent';
  const watchlistType: WatchlistTypeFilter = isWatchlistTypeFilter(filters.watchlistType) ? filters.watchlistType : 'all';

  const watched = parsed.watched === undefined ? {} : parsed.watched;
  if (!isPlainObject(watched)) {
    return { ok: false, error: friendly };
  }

  return {
    ok: true,
    data: {
      watchlist: {
        follows: wl.follows.map(rebuildFollow),
        followedLeadNames: wl.followedLeadNames.slice(),
        alerts: wl.alerts.slice(0, 30).map(rebuildAlert),
        lastCheckedAt: typeof wl.lastCheckedAt === 'string' ? wl.lastCheckedAt.slice(0, 40) : null,
      },
      watched: sanitizeWatched(watched),
      settings: {
        welcomeDismissed: settings.welcomeDismissed,
        // Missing or unsupported values (older backups) fall back to the default.
        alertsRange: normalizeAlertsRange(settings.alertsRange),
        deletedAlertIds: sanitizeIds(settings.deletedAlertIds),
        discoverTypeFilter,
        hideWatched: settings.hideWatched === true,
        myServices: sanitizeMyServices(settings.myServices),
      },
      filters: {
        watchlistOnly,
        upcomingStatus,
        upcomingPlatforms,
        upcomingSort: filters.upcomingSort,
        watchlistSort,
        watchlistType,
      },
    },
  };
}

/** Writes the small settings of an import to localStorage. Follows, alerts, watched marks, and lead names are saved by the app through persist.ts. */
export function applyCouchSettingsToStorage(backup: CouchData) {
  try {
    if (backup.watchlist.lastCheckedAt) {
      localStorage.setItem(LAST_CHECK_KEY, backup.watchlist.lastCheckedAt);
    } else {
      localStorage.removeItem(LAST_CHECK_KEY);
    }
    if (backup.settings.hideWatched) localStorage.setItem(HIDE_WATCHED_KEY, 'true');
    else localStorage.removeItem(HIDE_WATCHED_KEY);
    if (backup.settings.welcomeDismissed) {
      localStorage.setItem(WELCOME_DISMISSED_KEY, 'true');
    } else {
      localStorage.removeItem(WELCOME_DISMISSED_KEY);
    }
  } catch {
    // ignore
  }
  saveMyServices(backup.settings.myServices);
  writeWatchlistOnly(backup.filters.watchlistOnly);
  writeStorage(PLATFORM_STORAGE_KEY, backup.filters.upcomingPlatforms);
  writeStorage(SORT_STORAGE_KEY, backup.filters.upcomingSort);
  writeWatchlistView({
    sort: backup.filters.watchlistSort ?? 'recent',
    typeFilter: backup.filters.watchlistType ?? 'all',
  });
}

/** localStorage key for the alerts range (#330). Starts with the app's prefix, so Reset app data clears it. */
export const ALERTS_RANGE_KEY = 'couch_alerts_range_v1';

export function readAlertsRange(): AlertsRange {
  try {
    const raw = localStorage.getItem(ALERTS_RANGE_KEY);
    return normalizeAlertsRange(raw == null ? null : JSON.parse(raw));
  } catch {
    return normalizeAlertsRange(null);
  }
}

export function writeAlertsRange(range: AlertsRange): void {
  try {
    localStorage.setItem(ALERTS_RANGE_KEY, JSON.stringify(range));
  } catch {
    // ignore
  }
}

/** localStorage key for deleted alert IDs (#330). Included in backups, so deleted alerts stay gone after a restore. */
export const DELETED_ALERTS_KEY = 'couch_deleted_alerts_v1';

export function readDeletedAlertIds(): string[] {
  try {
    const raw = localStorage.getItem(DELETED_ALERTS_KEY);
    return raw == null ? [] : sanitizeIds(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function writeDeletedAlertIds(ids: readonly string[]): void {
  try {
    localStorage.setItem(DELETED_ALERTS_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}
