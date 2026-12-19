/** Site title, credits, and maker info. */

/** Lowercase, no spaces. Prefix for storage keys (`turn_*`) and caches (`turn-*`). Must match PREFIX in public/sw.js. */
export const APP_ID = 'turn';

/** Where the app is served. Must match `base` in vite.config.ts and the paths in public/manifest.webmanifest. */
export const BASE_PATH = '/turn/';

export const SITE = {
  name: 'Turn',
  /** Small muted line under the app name in the header (#160). */
  brandLine: 'from Horse Pocket',
  /** The full name for the About title and the install texts: "<App> from Horse Pocket" (#160). */
  fullName: 'Turn from Horse Pocket',
  description: "It's your Turn! Roll some dice or spin the wheel.",
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  disclaimer: 'Results are random. Do not use for gambling.',
} as const;
