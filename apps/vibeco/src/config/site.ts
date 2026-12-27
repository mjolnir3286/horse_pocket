/** Site title, credits, and maker info. */

/** Lowercase, no spaces. Prefix for storage keys (`vibeco_*`) and caches (`vibeco-*`). Must match PREFIX in public/sw.js. */
export const APP_ID = 'vibeco';

/** Where the app is served. Must match `base` in vite.config.ts and the paths in public/manifest.webmanifest. */
export const BASE_PATH = '/vibeco/';

export const SITE = {
  name: 'VibeCo Dev',
  /** Small muted line under the app name (#160). */
  brandLine: 'from Horse Pocket',
  /** The full name for the About title and the install texts (#160). */
  fullName: 'VibeCo Dev from Horse Pocket',
  description: 'An idle game about running a tiny app studio with AI bots. Everything stays on your device.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  disclaimer: 'VibeCo Dev is a game. Its studios, apps, bots, markets and offers are all pretend.',
} as const;

/** Shown under the shared first-visit notice. */
export const LEGAL_DETAILS = 'This is a game. Nothing in it has real-world value.';
