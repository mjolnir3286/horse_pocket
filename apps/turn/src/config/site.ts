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
  description:
    'Turn rolls dice for tabletop games and spins a wheel to pick from your own list. Every result is fair. No account; everything stays on your device.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  devNotice: 'These apps are in active development, so expect occasional bugs and changes.',
  credits: [{ text: 'Icons: Lucide (ISC)', url: 'https://lucide.dev' }],
  disclaimer: 'Results are random. Turn is for games and everyday choices, not for anything with real stakes.',
} as const;

/** Shown on the first-visit notice. */
export const LEGAL_DETAILS =
  'Turn saves your spinner lists on this device only. It does not send them anywhere, and dice results are not saved.';
