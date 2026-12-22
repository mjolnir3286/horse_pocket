/** Site title, credits, and maker info. */

/** Lowercase, no spaces. Prefix for storage keys (`stable_*`) and caches (`stable-*`). Must match PREFIX in public/sw.js. */
export const APP_ID = 'stable';

/** Where the app is served. Must match `base` in vite.config.ts and the paths in public/manifest.webmanifest. */
export const BASE_PATH = '/stable/';

export const SITE = {
  name: 'Stable',
  /** Small muted line under the app name in the header (#160). */
  brandLine: 'from Horse Pocket',
  /** The full name for the About title and the install texts: "<App> from Horse Pocket" (#160). */
  fullName: 'Stable from Horse Pocket',
  description: 'Stable keeps the people in your life close: their details, dates to remember, how everyone is connected, and notes like gift ideas. No account; everything stays on your device.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
} as const;
