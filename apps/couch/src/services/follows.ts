import type { NewEpisodeAlert } from '../types/streaming';
import { getTvExternalIds, type TmdbMediaType } from './tmdb';
import { getShowStatus, lookupTvmazeId, type TvmazeEpisode } from './tvmaze';

/**
 * Follows live only in this browser (IndexedDB, see persist.ts). Each follow is stored by id:
 * TMDB id for search/where-to-watch and TVmaze id for episode tracking.
 */
export interface FollowedTitle {
  key: string; // "tv-1399", "movie-438631", or "tvmaze-82" for Upcoming follows without a TMDB match
  mediaType: TmdbMediaType;
  tmdbId: number | null;
  tvmazeId: number | null;
  title: string;
  year: string | null;
  releaseDate?: string | null;
  posterPath: string | null;
  followedAt: string;
  /** Last aired episode we've already accounted for. Only newer ones notify. */
  lastNotifiedEpisodeId: number | null;
  lastNotifiedAirstamp: string | null;
  lastStatus?: {
    checkedAt: string;
    network: string | null;
    showStatus: string;
    tvmazeUrl: string;
    previous: TvmazeEpisode | null;
    next: TvmazeEpisode | null;
  };
  /** true when no TVmaze match could be found, so episode alerts aren't possible. */
  untracked?: boolean;
}

export const LAST_CHECK_KEY = 'couch_last_episode_check_v1';

export function followKey(type: TmdbMediaType, tmdbId: number): string {
  return `${type}-${tmdbId}`;
}

export function readLastCheck(): string | null {
  try {
    return localStorage.getItem(LAST_CHECK_KEY);
  } catch {
    return null;
  }
}

function writeLastCheck(iso: string) {
  try {
    localStorage.setItem(LAST_CHECK_KEY, iso);
  } catch {
    // ignore
  }
}

/** Resolve a TMDB show to its TVmaze id via the IMDb id (or TheTVDB id) from TMDB external_ids. */
export async function resolveTvmazeId(tmdbTvId: number): Promise<number | null> {
  try {
    const ids = await getTvExternalIds(tmdbTvId);
    return await lookupTvmazeId(ids);
  } catch {
    return null;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Check every followed show on TVmaze. The first check after following only records a
 * baseline; after that, an alert is produced only for an aired episode we haven't seen.
 */
const CHECK_TTL_MS = 6 * 60 * 60 * 1000;

function isFresh(checkedAt?: string): boolean {
  if (!checkedAt) return false;
  const t = new Date(checkedAt).getTime();
  return Number.isFinite(t) && Date.now() - t < CHECK_TTL_MS;
}

/** When an episode aired, ms, from its airstamp or air date; NaN when unknown. */
export function episodeAiredAt(ep: Pick<TvmazeEpisode, 'airstamp' | 'airdate'>): number {
  const stamp = ep.airstamp ? Date.parse(ep.airstamp) : NaN;
  if (Number.isFinite(stamp)) return stamp;
  return ep.airdate ? Date.parse(`${ep.airdate}T00:00:00`) : NaN;
}

/**
 * Check followed shows. On open, skip fetching a show if it was checked in the last 6 hours and use its
 * stored status instead. Manual refresh passes force=true.
 * Candidates (#330): each followed show's latest aired episode, when it aired within the lookback window
 * that starts at `lookbackStart` (ms), or any time when `lookbackStart` is null. The shared mergeAlerts
 * then leaves out deleted alerts and keeps listed alerts' read state, so widening the range and refreshing
 * brings in older latest episodes that weren't deleted.
 */
export async function checkFollowedShows(
  follows: FollowedTitle[],
  force = false,
  lookbackStart: number | null = null
): Promise<{ follows: FollowedTitle[]; alerts: NewEpisodeAlert[]; errors: number }> {
  const now = new Date().toISOString();
  const alerts: NewEpisodeAlert[] = [];
  let errors = 0;
  const updated: FollowedTitle[] = [];

  const addCandidate = (f: FollowedTitle, prev: TvmazeEpisode | null, network: string | null) => {
    if (!prev) return;
    const airedAt = episodeAiredAt(prev);
    if (lookbackStart != null && Number.isFinite(airedAt) && airedAt < lookbackStart) return;
    if (alerts.some((a) => a.id === `ep-${prev.id}`)) return;
    alerts.push({
      id: `ep-${prev.id}`,
      followKey: f.key,
      showTitle: f.title,
      season: prev.season,
      episode: prev.number ?? 0,
      episodeTitle: prev.name,
      airdate: prev.airdate,
      network,
      detectedAt: now,
    });
  };

  for (const original of follows) {
    let f = { ...original };
    if (f.mediaType !== 'tv') {
      updated.push(f);
      continue;
    }
    if (f.tvmazeId == null && f.tmdbId != null && !f.untracked) {
      const id = await resolveTvmazeId(f.tmdbId);
      f = id ? { ...f, tvmazeId: id } : { ...f, untracked: true };
    }
    if (f.tvmazeId == null) {
      updated.push(f);
      continue;
    }
    if (!force && isFresh(f.lastStatus?.checkedAt)) {
      addCandidate(f, f.lastStatus?.previous ?? null, f.lastStatus?.network ?? null);
      updated.push(f);
      continue;
    }
    try {
      const status = await getShowStatus(f.tvmazeId, force);
      addCandidate(f, status.previous, status.network);
      if (status.previous) {
        f.lastNotifiedEpisodeId = status.previous.id;
        f.lastNotifiedAirstamp = status.previous.airstamp;
      }
      f.lastStatus = {
        checkedAt: now,
        network: status.network,
        showStatus: status.status,
        tvmazeUrl: status.url,
        previous: status.previous,
        next: status.next,
      };
    } catch {
      errors += 1;
    }
    updated.push(f);
    await sleep(150); // stay well under TVmaze's 20 calls / 10 s
  }

  writeLastCheck(now);
  return { follows: updated, alerts, errors };
}
