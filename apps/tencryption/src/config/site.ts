/** Site title, credits, and maker info. */

/** Lowercase, no spaces. Prefix for storage keys (`tencryption_*`) and caches (`tencryption-*`). Must match PREFIX in public/sw.js. */
export const APP_ID = 'tencryption';

/** Where the app is served. Must match `base` in vite.config.ts and the paths in public/manifest.webmanifest. */
export const BASE_PATH = '/tencryption/';

export const SITE = {
  name: 'Tencryption',
  /** Small muted line under the app name in the header (#160). */
  brandLine: 'from Horse Pocket',
  /** The full name for the About title and the install texts: "<App> from Horse Pocket" (#160). */
  fullName: 'Tencryption from Horse Pocket',
  description: 'A cipher puzzle game. Crack intercepted messages and build the machine one part at a time. Everything stays on your device.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  disclaimer: 'Tencryption is a game for learning. Its classic ciphers are not secure, so never use them to protect real secrets.',
} as const;

/** Shown under the shared first-visit notice. */
export const LEGAL_DETAILS = 'These puzzles are for learning. They don’t protect real secrets.';
