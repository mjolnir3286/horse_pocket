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
  description: 'Loft helps you find books, keep a Readlist, and follow authors to keep up with their new releases.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  builtWith: 'Built with help from AI tools.',
} as const;

/** Shown on the first-visit notice. */
export const LEGAL_DETAILS =
  "Searches and lookups go to outside data services. Horse Pocket doesn't use them to identify or track you.";
