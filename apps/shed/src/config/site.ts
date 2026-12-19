/** Site title, credits, and maker info. */

/** Lowercase, no spaces. Prefix for storage keys (`shed_*`) and caches (`shed-*`). Must match PREFIX in public/sw.js. */
export const APP_ID = 'shed';

/** Where the app is served. Must match `base` in vite.config.ts and the paths in public/manifest.webmanifest. */
export const BASE_PATH = '/shed/';

export const SITE = {
  name: 'Shed',
  /** Small muted line under the app name in the header (#160). */
  brandLine: 'from Horse Pocket',
  /** The full name for the About title and the install texts: "<App> from Horse Pocket" (#160). */
  fullName: 'Shed from Horse Pocket',
  description:
    'Shed helps you track what you eat, calories, and other nutrition. Add foods by scanning labels or barcodes, searching the name, or manually. The journal lets you log thoughts, medications, and more.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  credits: [
    { text: 'Food data: USDA FoodData Central', url: 'https://fdc.nal.usda.gov/' },
  ],
  formulaNote: 'Daily target: Mifflin-St Jeor equation with standard activity factors.',
  disclaimer: 'Estimates only, not medical or nutrition advice.',
} as const;

/** Shown on the first-visit notice. */
export const LEGAL_DETAILS = [
  'Not medical or nutrition advice.',
  "Searches and lookups go to outside data services. Horse Pocket doesn't use them to identify or track you.",
] as const;
