import { dedupe } from '../lib/cache';
import { posterUrl, relayGet } from './tmdb';
import type { TmdbMediaType } from './tmdb';

/** One billed actor for the Top cast row (#50). */
export interface CastMember {
  name: string;
  character: string;
  /** Small photo URL (TMDB w185 or TVmaze medium), or null for the initials placeholder. */
  photo: string | null;
}

const TVMAZE = 'https://api.tvmaze.com';
const memory = new Map<string, CastMember[]>();

interface TmdbCredits {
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

/**
 * Top cast for a title (#50). TMDB movies and shows use /movie|tv/{id}?append_to_response=credits
 * through couch-relay; TVmaze-only shows use TVmaze /shows/{id}/cast. Kept in memory for the session.
 */
export async function getTopCast(t: { mediaType: TmdbMediaType; id: number; tmdbless: boolean; tvmazeId: number | null }): Promise<CastMember[]> {
  if (t.tmdbless) {
    if (t.tvmazeId == null) return [];
    const key = 'tvmaze-' + t.tvmazeId;
    const hit = memory.get(key);
    if (hit) return hit;
    return dedupe('cast:' + key, async () => {
      const res = await fetch(TVMAZE + '/shows/' + t.tvmazeId + '/cast');
      if (!res.ok) throw new Error('TVmaze HTTP ' + res.status);
      const list = tvmazeCast(await res.json());
      memory.set(key, list);
      return list;
    });
  }
  const key = t.mediaType + '-' + t.id;
  const hit = memory.get(key);
  if (hit) return hit;
  return dedupe('cast:' + key, async () => {
    const data = await relayGet<TmdbCredits>('/' + t.mediaType + '/' + t.id, { language: 'en-US', append_to_response: 'credits' });
    const list = tmdbCast(data);
    memory.set(key, list);
    return list;
  });
}
