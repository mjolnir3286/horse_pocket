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
    'Couch helps you browse upcoming releases, find where movies and shows stream, see what’s popular on your services, and keep up with new episodes. No account; everything stays on your device.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  devNotice: 'These apps are in active development, so expect occasional bugs and changes.',
  credits: [
    { text: 'Show data: TVmaze', url: 'https://www.tvmaze.com' },
    { text: 'Where to watch: JustWatch', url: 'https://www.justwatch.com' },
    { text: 'Icons: Lucide (ISC)', url: 'https://lucide.dev' },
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
  'Couch saves your Watchlist, watched marks, services, and settings on this device only. Your lists are not uploaded. Searches go to TMDB through the Horse Pocket relay, a small service that passes requests along. Nothing about you is stored or sent with them. Show and episode lookups go to TVmaze.';
