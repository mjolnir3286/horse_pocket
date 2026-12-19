/** Site title, credits, and maker info. */

/** Lowercase, no spaces. Prefix for storage keys (`couch_*`) and caches (`couch-*`). Must match the cache names in public/sw.js. */
export const APP_ID = 'couch';

/** Where the app is served. Must match `base` in vite.config.ts and the paths in public/manifest.webmanifest. */
export const BASE_PATH = '/couch/';

export const SITE = {
  name: 'Couch',
  /** Small muted line under the app name in the header (#160). */
  brandLine: 'from Horse Pocket',
  /** The full name for the About title and the install texts: "<App> from Horse Pocket" (#160). */
  fullName: 'Couch from Horse Pocket',
  description:
    "Couch helps you find where movies and shows are streamed, see what's new and popular, and keep up with new episodes of your favorite shows.",
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  credits: [
    { text: 'Show data: TVmaze', url: 'https://www.tvmaze.com' },
    { text: 'Where to watch: JustWatch', url: 'https://www.justwatch.com' },
  ],
  tvmazeLicenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  tmdb: {
    notice: 'This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.',
    url: 'https://www.themoviedb.org',
  },
  disclaimer: 'Couch isn’t affiliated with any streaming platform or data source.',
} as const;

/** Shown on the first-visit notice. */
export const LEGAL_DETAILS =
  "Searches and lookups go to outside data services. Horse Pocket doesn't use them to identify or track you.";
