/** Site title, credits, and maker info. */

/** Lowercase, no spaces. Prefix for storage keys (`bleat_*`) and caches (`bleat-*`). Must match PREFIX in public/sw.js. */
export const APP_ID = 'bleat';

/** Where the app is served. Must match `base` in vite.config.ts and the paths in public/manifest.webmanifest. */
export const BASE_PATH = '/bleat/';

export const SITE = {
  name: 'Bleat',
  /** Small muted line under the app name in the header (#160). */
  brandLine: 'from Horse Pocket',
  /** The full name for the About title and the install texts: "<App> from Horse Pocket" (#160). */
  fullName: 'Bleat from Horse Pocket',
  description: 'Bleat lets you take notes with text or voice. Recordings are never saved.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  disclaimer: 'Speech-to-text makes mistakes. Check transcribed notes before you rely on them.',
} as const;
