/** Site title, credits, and maker info. */

/** Lowercase, no spaces. Prefix for storage keys (`loft_*`) and caches (`loft-*`). Must match PREFIX in public/sw.js. */
export const APP_ID = 'loft';

/** Where the app is served. Must match `base` in vite.config.ts and the paths in public/manifest.webmanifest. */
export const BASE_PATH = '/loft/';

export const SITE = {
  name: 'Loft',
  /** Small muted line under the app name in the header (#160). */
  brandLine: 'from Horse Pocket',
  /** The full name for the About title and the install texts: "<App> from Horse Pocket" (#160). */
  fullName: 'Loft from Horse Pocket',
  description: 'Find books, keep a Readlist, follow authors, and see new releases. No account; your lists stay on your device.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  builtWith: 'Built with help from AI tools.',
  devNotice: 'These apps are in active development, so expect occasional bugs and changes.',
  credits: [
    { text: 'Book data and covers: Open Library (Internet Archive)', url: 'https://openlibrary.org' },
    { text: 'Icons: Lucide (ISC)', url: 'https://lucide.dev' },
  ],
  creditsNote:
    'Open Library is a free, crowd-edited catalog, so dates, covers, and series can be missing or wrong. Searches, author pages, and covers are loaded from Open Library. The shared Upcoming list and the weekly Popular list are prepared once a day from the same catalog. Your lists are not sent anywhere.',
  disclaimer: 'Loft is for personal reading lists. Book details come from Open Library and may be incomplete.',
} as const;

/** Shown on the first-visit notice. */
export const LEGAL_DETAILS =
  'Loft saves your Readlist, ratings, notes, and followed authors on this device only. Searches, book details, and cover images are requested from Open Library, which sees those requests. The shared Upcoming list and the weekly Popular list are loaded with the app.';
