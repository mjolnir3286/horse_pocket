import { cacheGet, cacheSet, dedupe } from '../lib/cache';
import { RELAY_URL } from '../config/relay';

/** Browser-side TVmaze calls (free, no key, CC BY-SA). Used for episode tracking. */
// TVmaze JSON lookups go through the Horse Pocket relay (#259); poster images stay direct.
const TVMAZE = `${RELAY_URL}/tvmaze`;
const STATUS_TTL_MS = 6 * 60 * 60 * 1000;
const LOOKUP_TTL_MS = 24 * 60 * 60 * 1000;
const STATUS_STORE = 'couch_tvmaze_status_v1';
const LOOKUP_STORE = 'couch_tvmaze_lookup_v1';

export interface TvmazeEpisode {
  id: number;
  season: number;
  number: number | null;
  name: string;
  airdate: string | null;
  airstamp: string | null;
}

export interface TvmazeShowStatus {
  id: number;
  name: string;
  status: string;
  network: string | null;
  url: string;
  previous: TvmazeEpisode | null;
  next: TvmazeEpisode | null;
  fetchedAt: string;
}

interface RawEpisode {
  id: number;
  season: number;
  number: number | null;
  name?: string;
  airdate?: string;
  airstamp?: string;
}

function toEpisode(e?: RawEpisode | null): TvmazeEpisode | null {
  if (!e) return null;
  return {
    id: e.id,
    season: e.season,
    number: e.number ?? null,
    name: e.name || 'Episode',
    airdate: e.airdate || null,
    airstamp: e.airstamp || null,
  };
}

/** Find a TVmaze show from the IMDb id TMDB gives us (fallback: TheTVDB id). Cached 24 hours. */
export async function lookupTvmazeId(ids: { imdbId: string | null; tvdbId: number | null }): Promise<number | null> {
  const key = `${ids.imdbId ?? ''}:${ids.tvdbId ?? ''}`;
  const cached = cacheGet<number | null>('local', LOOKUP_STORE, key);
  if (cached !== undefined) return cached;
  return dedupe(`lookup:${key}`, async () => {
    const again = cacheGet<number | null>('local', LOOKUP_STORE, key);
    if (again !== undefined) return again;
    const tries: string[] = [];
    if (ids.imdbId) tries.push(`imdb=${encodeURIComponent(ids.imdbId)}`);
    if (ids.tvdbId) tries.push(`thetvdb=${ids.tvdbId}`);
    for (const q of tries) {
      try {
        const res = await fetch(`${TVMAZE}/lookup/shows?${q}`);
        if (res.ok) {
          const show = (await res.json()) as { id?: number };
          if (show.id) {
            cacheSet('local', LOOKUP_STORE, key, show.id, LOOKUP_TTL_MS);
            return show.id;
          }
        }
      } catch {
        // try the next id
      }
    }
    cacheSet('local', LOOKUP_STORE, key, null, LOOKUP_TTL_MS);
    return null;
  });
}

export async function getShowStatus(tvmazeId: number, force = false): Promise<TvmazeShowStatus> {
  const key = String(tvmazeId);
  if (!force) {
    const cached = cacheGet<TvmazeShowStatus>('local', STATUS_STORE, key);
    if (cached) return cached;
  }
  return dedupe(`status:${key}:${force ? 'force' : 'normal'}`, async () => {
    if (!force) {
      const again = cacheGet<TvmazeShowStatus>('local', STATUS_STORE, key);
      if (again) return again;
    }
    const res = await fetch(`${TVMAZE}/shows/${tvmazeId}?embed[]=nextepisode&embed[]=previousepisode`);
    if (!res.ok) throw new Error(`TVmaze HTTP ${res.status}`);
    const s = (await res.json()) as {
      id: number;
      name: string;
      status?: string;
      url?: string;
      network?: { name: string } | null;
      webChannel?: { name: string } | null;
      _embedded?: { nextepisode?: RawEpisode; previousepisode?: RawEpisode };
    };
    const status: TvmazeShowStatus = {
      id: s.id,
      name: s.name,
      status: s.status || 'Unknown',
      network: s.webChannel?.name ?? s.network?.name ?? null,
      url: s.url || `https://www.tvmaze.com/shows/${s.id}`,
      previous: toEpisode(s._embedded?.previousepisode),
      next: toEpisode(s._embedded?.nextepisode),
      fetchedAt: new Date().toISOString(),
    };
    cacheSet('local', STATUS_STORE, key, status, STATUS_TTL_MS);
    return status;
  });
}

const episodeMemory = new Map<number, { at: number; episodes: TvmazeEpisode[] }>();
const EPISODES_TTL_MS = 6 * 60 * 60 * 1000;

/**
 * Every episode of a show from TVmaze (free, no key). Kept in memory for 6 hours,
 * and in sessionStorage for shows small enough not to crowd storage.
 */
export async function getShowEpisodes(tvmazeId: number): Promise<TvmazeEpisode[]> {
  const mem = episodeMemory.get(tvmazeId);
  if (mem && Date.now() - mem.at < EPISODES_TTL_MS) return mem.episodes;
  const sessionKey = String(tvmazeId);
  const cached = cacheGet<TvmazeEpisode[]>('session', 'couch_tvmaze_episodes_v1', sessionKey);
  if (cached) {
    episodeMemory.set(tvmazeId, { at: Date.now(), episodes: cached });
    return cached;
  }
  return dedupe(`episodes:${tvmazeId}`, async () => {
    const res = await fetch(`${TVMAZE}/shows/${tvmazeId}/episodes`);
    if (!res.ok) throw new Error(`TVmaze HTTP ${res.status}`);
    const raw = (await res.json()) as RawEpisode[];
    const episodes = (Array.isArray(raw) ? raw : []).map((e) => toEpisode(e)).filter((e): e is TvmazeEpisode => e !== null);
    episodeMemory.set(tvmazeId, { at: Date.now(), episodes });
    if (episodes.length <= 400) cacheSet('session', 'couch_tvmaze_episodes_v1', sessionKey, episodes, EPISODES_TTL_MS);
    saveEpisodeRefs(tvmazeId, episodes);
    return episodes;
  });
}

/** Compact episode refs (id, airstamp, airdate) for the Watchlist's caught-up checks. */
export interface EpisodeRefLite {
  id: number;
  airstamp: string | null;
  airdate: string | null;
}

type RefTuple = [number, string | null, string | null];
const REFS_STORE = 'couch_tvmaze_episode_refs_v1';
const REFS_TTL_MS = 12 * 60 * 60 * 1000;
/** Very long shows stay in memory only so localStorage isn't crowded. */
const REFS_MAX_STORED = 1500;

function saveEpisodeRefs(tvmazeId: number, episodes: EpisodeRefLite[]) {
  if (episodes.length > REFS_MAX_STORED) return;
  const tuples: RefTuple[] = episodes.map((e) => [e.id, e.airstamp, e.airdate]);
  cacheSet('local', REFS_STORE, String(tvmazeId), tuples, REFS_TTL_MS);
}

/** Episode refs already on hand (memory or localStorage), without a network call. */
export function peekShowEpisodeRefs(tvmazeId: number): EpisodeRefLite[] | undefined {
  const mem = episodeMemory.get(tvmazeId);
  if (mem && Date.now() - mem.at < EPISODES_TTL_MS) return mem.episodes;
  const tuples = cacheGet<RefTuple[]>('local', REFS_STORE, String(tvmazeId));
  if (!Array.isArray(tuples)) return undefined;
  return tuples
    .filter((t) => Array.isArray(t) && typeof t[0] === 'number')
    .map(([id, airstamp, airdate]) => ({
      id,
      airstamp: typeof airstamp === 'string' ? airstamp : null,
      airdate: typeof airdate === 'string' ? airdate : null,
    }));
}

/** Episode refs for a show: cached copy if fresh, otherwise one TVmaze call (also fills the full-episode cache). */
export async function getShowEpisodeRefs(tvmazeId: number): Promise<EpisodeRefLite[]> {
  return peekShowEpisodeRefs(tvmazeId) ?? getShowEpisodes(tvmazeId);
}

const LATEST_AIRED_STORE = 'couch_tvmaze_latest_aired_v1';
const LATEST_AIRED_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * The most recently aired episode of a show. Used by Discover so a caught-up
 * mark does not keep looking “Watched” after something new airs. Cached 24 hours.
 */
export async function getLatestAiredEpisode(tvmazeId: number): Promise<TvmazeEpisode | null> {
  const key = String(tvmazeId);
  const cached = cacheGet<TvmazeEpisode | null>('local', LATEST_AIRED_STORE, key);
  if (cached !== undefined) return cached;
  return dedupe(`latest-aired:${key}`, async () => {
    const again = cacheGet<TvmazeEpisode | null>('local', LATEST_AIRED_STORE, key);
    if (again !== undefined) return again;
    const status = await getShowStatus(tvmazeId);
    const ep = status.previous;
    cacheSet('local', LATEST_AIRED_STORE, key, ep, LATEST_AIRED_TTL_MS);
    return ep;
  });
}

const SUMMARY_STORE = 'couch_tvmaze_summaries_v1';

const SUMMARY_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#39': "'",
  '#x27': "'",
  nbsp: ' ',
};

/** Removes tags by walking the text once, so leftover pieces never form a new tag. */
function stripTags(html: string): string {
  let out = '';
  let inTag = false;
  for (const ch of html) {
    if (ch === '<') inTag = true;
    else if (ch === '>' && inTag) inTag = false;
    else if (!inTag) out += ch;
  }
  return out;
}

/** Plain text of a TVmaze summary (TVmaze sends it as a small HTML paragraph). */
export function summaryText(html: string | null | undefined): string {
  if (!html) return '';
  let text: string;
  if (typeof DOMParser !== 'undefined') {
    // The browser parses the HTML and decodes entities once.
    text = new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '';
  } else {
    // Single pass, so `&amp;lt;` decodes to `&lt;` and is not decoded again.
    text = stripTags(html).replace(/&(amp|lt|gt|quot|#39|#x27|nbsp);/g, (m, name: string) => SUMMARY_ENTITIES[name] ?? m);
  }
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * A TVmaze-only show's summary, for the Synopsis section of cards without a TMDB match.
 * Loaded only when Synopsis is expanded (#404). Cached 24 hours.
 */
export async function getTvmazeSummary(tvmazeId: number): Promise<string> {
  const key = String(tvmazeId);
  const cached = cacheGet<string>('local', SUMMARY_STORE, key);
  if (cached !== undefined) return cached;
  return dedupe(`summary:${key}`, async () => {
    const again = cacheGet<string>('local', SUMMARY_STORE, key);
    if (again !== undefined) return again;
    const res = await fetch(`${TVMAZE}/shows/${tvmazeId}`);
    if (!res.ok) throw new Error(`TVmaze HTTP ${res.status}`);
    const s = (await res.json()) as { summary?: string | null };
    const text = summaryText(s.summary);
    cacheSet('local', SUMMARY_STORE, key, text, LOOKUP_TTL_MS);
    return text;
  });
}
