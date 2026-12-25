/** Site title, credits, and maker info. */

/** Lowercase, no spaces. Prefix for storage keys (`handkerchief_*`) and caches (`handkerchief-*`). Must match PREFIX in public/sw.js. */
export const APP_ID = 'handkerchief';

/** Where the app is served. Must match `base` in vite.config.ts and the paths in public/manifest.webmanifest. */
export const BASE_PATH = '/handkerchief/';

export const SITE = {
  name: 'Handkerchief',
  /** Small muted line under the app name in the header (#160). */
  brandLine: 'from Horse Pocket',
  /** The full name for the About title and the install texts: "<App> from Horse Pocket" (#160). */
  fullName: 'Handkerchief from Horse Pocket',
  description: 'A cozy room designer. Shape a floor, decorate it, and draw your own wallpaper, rugs, and furniture. Everything stays on your device.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  builtWith: 'Built with help from AI tools.',
} as const;
