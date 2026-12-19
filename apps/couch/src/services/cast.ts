import { cacheGet, cacheSet, dedupe } from '../lib/cache';
import { DETAILS_TTL_MS, cacheTvSeasons, getTvDetailsWithCredits, posterUrl, relayGet } from './tmdb';
import { RELAY_URL } from '../config/relay';
import type { TmdbMediaType } from './tmdb';

/** One billed actor for the Top cast row (#50). */
export interface CastMember {
  name: string;
  character: string;
  /** Small photo URL (TMDB w185 or TVmaze medium), or null for the initials placeholder. */
  photo: string | null;
}

// TVmaze JSON lookups go through the Horse Pocket relay (#259); cast photos stay direct.
const TVMAZE = `${RELAY_URL}/tvmaze`;
/** On-device cast cache, same store kind and 24-hour TTL as providers, external IDs and seasons. */
const CAST_STORE = 'couch_cast_v1';

export interface TmdbCredits {
  credits?: { cast?: Array<{ name?: string; character?: string; profile_path?: string | null; order?: number }> };
}

/** TMDB cast in billing order (the credits list is already sorted by billing). */
export function tmdbCast(data: TmdbCredits): CastMember[] {
  const list = [...(data.credits?.cast ?? [])].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  return list
    .filter((c) => typeof c.name === 'string' && c.name.trim())
    .map((c) => ({ name: c.name!.trim(), character: (c.character ?? '').trim(), photo: posterUrl(c.profile_path ?? null, 'w185') }));
}

interface TvmazeCastEntry {
  person?: { name?: string; image?: { medium?: string | null } | null };
  character?: { name?: string };
}

/** TVmaze cast in the order TVmaze lists it (billing order). */
export function tvmazeCast(raw: unknown): CastMember[] {
  return (Array.isArray(raw) ? (raw as TvmazeCastEntry[]) : [])
    .filter((c) => typeof c.person?.name === 'string' && c.person.name.trim())
    .map((c) => ({
      name: c.person!.name!.trim(),
      character: (c.character?.name ?? '').trim(),
      photo: c.person?.image?.medium ?? null,
    }));
}

/** Saves TMDB cast from a details response with credits appended (also used by the seasons call). */
export function cacheTmdbCast(mediaType: TmdbMediaType, id: number, data: TmdbCredits): CastMember[] {
  const list = tmdbCast(data);
  cacheSet('local', CAST_STORE, mediaType + '-' + id, list, DETAILS_TTL_MS);
  return list;
}

/**
 * Top cast for a title (#50). TMDB movies and shows use /movie|tv/{id}?append_to_response=credits
 * through couch-relay (shows share the seasons call to /tv/{id}); TVmaze-only shows use TVmaze /shows/{id}/cast.
 * Cached on the device for 24 hours.
 */
export async function getTopCast(t: { mediaType: TmdbMediaType; id: number; tmdbless: boolean; tvmazeId: number | null }): Promise<CastMember[]> {
  if (t.tmdbless) {
    if (t.tvmazeId == null) return [];
    const key = 'tvmaze-' + t.tvmazeId;
    const hit = cacheGet<CastMember[]>('local', CAST_STORE, key);
    if (hit !== undefined) return hit;
    return dedupe('cast:' + key, async () => {
      const again = cacheGet<CastMember[]>('local', CAST_STORE, key);
      if (again !== undefined) return again;
      const res = await fetch(TVMAZE + '/shows/' + t.tvmazeId + '/cast');
      if (!res.ok) throw new Error('TVmaze HTTP ' + res.status);
      const list = tvmazeCast(await res.json());
      cacheSet('local', CAST_STORE, key, list, DETAILS_TTL_MS);
      return list;
    });
  }
  const key = t.mediaType + '-' + t.id;
  const hit = cacheGet<CastMember[]>('local', CAST_STORE, key);
  if (hit !== undefined) return hit;
  return dedupe('cast:' + key, async () => {
    const again = cacheGet<CastMember[]>('local', CAST_STORE, key);
    if (again !== undefined) return again;
    if (t.mediaType === 'tv') {
      // Same /tv/{id} request the seasons call makes (shared in-flight), so a show costs one request.
      const data = await getTvDetailsWithCredits(t.id);
      cacheTvSeasons(t.id, data);
      return cacheTmdbCast('tv', t.id, data);
    }
    const data = await relayGet<TmdbCredits>('/movie/' + t.id, { language: 'en-US', append_to_response: 'credits' });
    return cacheTmdbCast('movie', t.id, data);
  });
}
