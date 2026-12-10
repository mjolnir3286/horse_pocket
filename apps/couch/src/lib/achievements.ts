/**
 * Couch's achievements (#127), for the shared achievements module (#49). Pure TypeScript with no React or
 * `@hp/shared` runtime imports, so the tests can run it in Node. Each is a one-time unlock. The App calls
 * `earn(id)` where the person first uses the feature (see the trigger notes below). Existing users start
 * with nothing earned.
 */
import type { WatchedStore } from '../services/watched';

export interface CouchAchievement {
  id: string;
  name: string;
  hint: string;
}

/** Ids as used at each `earn()` call, so the call sites and the tests agree. */
export const ACH = {
  firstDiscovery: 'first-discovery',
  watchlisted: 'watchlisted',
  movieNight: 'movie-night',
  episodeOne: 'episode-one',
  nextUp: 'next-up',
  bingeReady: 'binge-ready',
  tunedIn: 'tuned-in',
  neverMissIt: 'never-miss-it',
  similarVibes: 'similar-vibes',
  screenLegend: 'screen-legend',
} as const;

/** How many watched titles earn Screen Legend. */
export const SCREEN_LEGEND_COUNT = 25;

export const COUCH_ACHIEVEMENTS: readonly CouchAchievement[] = [
  { id: ACH.firstDiscovery, name: 'First Discovery', hint: 'Searched Discover for the first time.' },
  { id: ACH.watchlisted, name: 'Watchlisted', hint: 'Added your first title to your Watchlist.' },
  { id: ACH.movieNight, name: 'Movie Night', hint: 'Marked your first movie watched.' },
  { id: ACH.episodeOne, name: 'Episode One', hint: 'Checked off your first episode.' },
  { id: ACH.nextUp, name: 'Next Up', hint: 'Added a Watch Next suggestion to your Watchlist.' },
  { id: ACH.bingeReady, name: 'Binge Ready', hint: 'Marked a whole show watched.' },
  { id: ACH.tunedIn, name: 'Tuned In', hint: 'Picked your first streaming service.' },
  { id: ACH.neverMissIt, name: 'Never Miss It', hint: 'Turned on episode alerts.' },
  { id: ACH.similarVibes, name: 'Similar Vibes', hint: 'Opened More like this on a title.' },
  { id: ACH.screenLegend, name: 'Screen Legend', hint: `Marked ${SCREEN_LEGEND_COUNT} titles watched.` },
];

/** Titles marked watched as a whole (a movie, or a show marked watched). Episode-only checks don't count. */
export function countWatchedTitles(store: WatchedStore): number {
  return Object.values(store).filter((e) => e.allAiredAt != null).length;
}

/**
 * Achievements earned by marking a title watched, given the store as it will be after the mark.
 * A show gives Binge Ready, a movie gives Movie Night, and Screen Legend follows the title count.
 */
export function achievementsForWatchedMark(mediaType: 'movie' | 'tv', storeAfter: WatchedStore): string[] {
  const ids: string[] = [mediaType === 'tv' ? ACH.bingeReady : ACH.movieNight];
  if (countWatchedTitles(storeAfter) >= SCREEN_LEGEND_COUNT) ids.push(ACH.screenLegend);
  return ids;
}
