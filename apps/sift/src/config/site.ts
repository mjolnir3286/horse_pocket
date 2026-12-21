/** Site title, credits, and maker info. */

/** Lowercase, no spaces. Prefix for storage keys (`sift_*`) and caches (`sift-*`). Must match PREFIX in public/sw.js. */
export const APP_ID = 'sift';

/** Where the app is served. Must match `base` in vite.config.ts and the paths in public/manifest.webmanifest. */
export const BASE_PATH = '/sift/';

export const SITE = {
  name: 'Sift',
  /** Small muted line under the app name in the header (#160). */
  brandLine: 'from Horse Pocket',
  /** The full name for the About title and the install texts: "<App> from Horse Pocket" (#160). */
  fullName: 'Sift from Horse Pocket',
  description: 'Sift is for reading and studying the Bible: a verse a day, the whole Bible in two translations, a timeline of its events and families, and your own notes and bookmarks.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  builtWith: 'Built with help from AI tools.',
  credits: [
    { text: 'World English Bible (public domain), from eBible.org', url: 'https://ebible.org/find/details.php?id=engwebp' },
    { text: 'King James Version (public domain), from eBible.org', url: 'https://ebible.org/find/details.php?id=eng-kjv2006' },
  ],
  creditsNote: 'Timeline dates are approximate.',
} as const;
