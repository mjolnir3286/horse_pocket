import type { PlatformId } from './streaming';

export type LeadAvailabilityStatus = 'upcoming' | 'available-now';

export interface UpcomingReleaseLead {
  id: string;
  showTitle: string;
  platformId: PlatformId | 'unknown';
  platformName: string;
  rawHeadline: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  firstSeenAt: string;
  lastSeenAt: string;
  extractedDateText: string | null;
  parsedDateIso: string | null;
  datePrecision: 'exact' | 'vague' | 'none';
  confirmationStatus: 'confirmed' | 'unconfirmed';
  availabilityStatus: LeadAvailabilityStatus;
  confidenceScore: number;
  matchedKeywords: string[];
  tvmaze?: {
    showId: number;
    matchedName: string;
    language?: string;
    webChannel?: string;
    nextEpisodeAirDate?: string;
    nextEpisodeName?: string;
    nextEpisodeSeason?: number;
    nextEpisodeNumber?: number;
  };
}

/** File-level credit written into upcoming-releases.json. Optional when reading older files. */
export const DAILY_LISTS_ATTRIBUTION = {
  tvmaze: 'Show data from TVmaze (https://www.tvmaze.com), licensed CC BY-SA',
  license: 'https://creativecommons.org/licenses/by-sa/4.0/',
} as const;

export interface DailyListsAttribution {
  tvmaze: string;
  license: string;
}

export interface DailyListsOutput {
  generatedAt: string;
  /** Present on files written after the TVmaze credit was added; older files omit it. */
  attribution?: DailyListsAttribution;
  feedsPolled: Array<{ name: string; url: string; status: 'ok' | 'error'; itemCount: number }>;
  totalRawItems: number;
  totalLeads: number;
  upcomingCount: number;
  availableNowCount: number;
  leads: UpcomingReleaseLead[];
}
