/** Site title, credits, and maker info. */

/** Lowercase, no spaces. Prefix for storage keys (`leaf_*`) and caches (`leaf-*`). Must match PREFIX in public/sw.js. */
export const APP_ID = 'leaf';

/** Where the app is served. Must match `base` in vite.config.ts and the paths in public/manifest.webmanifest. */
export const BASE_PATH = '/leaf/';

export const SITE = {
  name: 'Leaf',
  brandLine: 'from Horse Pocket',
  fullName: 'Leaf from Horse Pocket',
  description: 'Quizzes and flashcards for studying. Everything stays on your device.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  disclaimer: 'Leaf is a study aid. Check imported or AI-generated questions against your notes.',
} as const;
