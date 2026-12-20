/** Site title, credits, and maker info. */

/** Lowercase, no spaces. Prefix for storage keys (`pffft_*`) and caches (`pffft-*`). Must match PREFIX in public/sw.js. */
export const APP_ID = 'pffft';

/** Where the app is served. Must match `base` in vite.config.ts and the paths in public/manifest.webmanifest. */
export const BASE_PATH = '/pffft/';

export const SITE = {
  name: 'Pffft!',
  /** Small muted line under the app name in the header (#160). */
  brandLine: 'from Horse Pocket',
  /** The full name for the About title and the install texts: "<App> from Horse Pocket" (#160). */
  fullName: 'Pffft! from Horse Pocket',
  description: 'A balloon-twisting game. Blow up balloons, twist them into animals and shapes, and take on Challenge levels. Everything stays on your device.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  disclaimer: 'Pffft! is a game for fun. Its balloons are pretend.',
} as const;
