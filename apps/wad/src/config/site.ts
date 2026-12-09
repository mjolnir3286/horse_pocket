/** Site title, credits, and maker info. */

/** Lowercase, no spaces. Prefix for storage keys (`wad_*`) and caches (`wad-*`). Must match PREFIX in public/sw.js. */
export const APP_ID = 'wad';

/** Where the app is served. Must match `base` in vite.config.ts and the paths in public/manifest.webmanifest. */
export const BASE_PATH = '/wad/';

export const SITE = {
  name: 'Wad',
  /** Small muted line under the app name in the header (#160). */
  brandLine: 'from Horse Pocket',
  /** The full name for the About title and the install texts: "<App> from Horse Pocket" (#160). */
  fullName: 'Wad from Horse Pocket',
  description:
    'Wad is a simple take-home budget, paycheck, and savings planner. Add income, taxes, and expenses, then try savings and growth calculators. No account; everything stays on your device.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  devNotice: 'These apps are in active development, so expect occasional bugs and changes.',
  credits: [
    { text: 'Charts: Recharts (MIT)', url: 'https://recharts.org' },
    { text: 'Icons: Lucide (ISC)', url: 'https://lucide.dev' },
  ],
  disclaimer:
    'Wad is for general budgeting, not tax, investment, or financial advice. Its figures are estimates based on what you enter.',
} as const;

/** Shown on the first-visit notice. */
export const LEGAL_DETAILS =
  'Wad saves your income, taxes, expenses, and plan figures on this device only. It does not send them anywhere, and it is not tax or financial advice.';
