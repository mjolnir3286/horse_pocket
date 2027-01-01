import type { UpcomingReleaseLead } from '../types/dailyLists';
import {
  computeAvailabilityStatus,
  isEnglishOrMissing,
  leadId,
  mergeLead,
  normalizeTitle,
  splitMultiTitle,
  tightNameMatch,
} from '../../daily-lists/titleUtils';

/*
 * Matches headline leads (from feedParser.ts) to TVmaze shows. It was the second half of the daily list script's
 * feed step until the central feeds were removed (#169), and is kept with the same rules for the
 * user-added feeds (#170): a lead survives only if a TVmaze show matches its title tightly and is English
 * (or has no language). A match with a next-episode date makes the lead confirmed.
 * It does no network work: the caller passes `lookup` (one TVmaze single-search, already tight-matched,
 * as `lookupTvMazeShow` in daily-lists/tvmazeClient.ts does).
 */

export type TvmazeMatch = NonNullable<UpcomingReleaseLead['tvmaze']>;
export type ShowLookup = (title: string) => Promise<TvmazeMatch | undefined>;

/** Max TVmaze show lookups per run. */
export const MAX_LOOKUPS_PER_RUN = 250;

export interface MatchResult {
  leads: UpcomingReleaseLead[];
  /** Leads dropped because no TVmaze show matched tightly. */
  dropped: number;
  /** Leads that got a confirmed date from TVmaze. */
  confirmed: number;
}

function withMatch(lead: UpcomingReleaseLead, match: TvmazeMatch, now: Date): { lead: UpcomingReleaseLead; confirmed: boolean } {
  const next: UpcomingReleaseLead = { ...lead, tvmaze: match };
  let confirmed = false;
  if (match.nextEpisodeAirDate) {
    next.confirmationStatus = 'confirmed';
    next.parsedDateIso = match.nextEpisodeAirDate;
    next.datePrecision = 'exact';
    next.confidenceScore = Number(Math.min(0.99, next.confidenceScore + 0.18).toFixed(2));
    confirmed = true;
  } else if (next.datePrecision === 'exact') {
    next.confidenceScore = Number(Math.min(0.96, next.confidenceScore + 0.1).toFixed(2));
  }
  next.availabilityStatus = computeAvailabilityStatus(next.parsedDateIso, now);
  return { lead: next, confirmed };
}

/**
 * Keeps the leads a TVmaze show matches tightly, and drops the rest. Leads already matched on an earlier
 * run are re-checked with the same tight and language rules. A multi-title headline
 * ("Stick and Being Huemann") is tried whole, then piece by piece, and each matching piece becomes its own lead.
 */
export async function matchLeadsToTvmaze(
  leads: UpcomingReleaseLead[],
  lookup: ShowLookup,
  now = new Date(),
  maxLookups = MAX_LOOKUPS_PER_RUN
): Promise<MatchResult> {
  const nowIso = now.toISOString();
  const cache = new Map<string, TvmazeMatch | undefined>();
  let lookups = 0;
  const lookupOnce = async (title: string): Promise<TvmazeMatch | undefined> => {
    const key = normalizeTitle(title);
    if (!key) return undefined;
    if (cache.has(key)) return cache.get(key);
    if (lookups >= maxLookups) return undefined;
    lookups += 1;
    const found = await lookup(title);
    cache.set(key, found);
    return found;
  };

  let dropped = 0;
  let confirmed = 0;
  const kept = new Map<string, UpcomingReleaseLead>();
  const keep = (lead: UpcomingReleaseLead) => {
    const prev = kept.get(lead.id);
    kept.set(lead.id, prev ? mergeLead(prev, lead, nowIso) : lead);
  };

  for (const lead of leads) {
    if (lead.tvmaze) {
      if (tightNameMatch(lead.showTitle, lead.tvmaze.matchedName) && isEnglishOrMissing(lead.tvmaze.language)) {
        keep(lead);
      } else {
        dropped += 1;
      }
      continue;
    }

    const whole = await lookupOnce(lead.showTitle);
    if (whole) {
      const result = withMatch(lead, whole, now);
      if (result.confirmed) confirmed += 1;
      keep(result.lead);
      continue;
    }

    let matchedPiece = false;
    for (const piece of splitMultiTitle(lead.showTitle)) {
      const found = await lookupOnce(piece);
      if (!found) continue;
      const clone: UpcomingReleaseLead = {
        ...lead,
        id: leadId(piece, lead.platformId),
        showTitle: piece,
        matchedKeywords: [...lead.matchedKeywords],
      };
      const result = withMatch(clone, found, now);
      if (result.confirmed) confirmed += 1;
      keep(result.lead);
      matchedPiece = true;
    }
    if (!matchedPiece) dropped += 1;
  }

  return { leads: Array.from(kept.values()), dropped, confirmed };
}
