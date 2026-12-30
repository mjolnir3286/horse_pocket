/** Site title, credits, and maker info. */

/** Lowercase, no spaces. Prefix for storage keys (`jockey_*`) and caches (`jockey-*`). Must match PREFIX in public/sw.js. */
export const APP_ID = 'jockey';

/** Where the app is served. Must match `base` in vite.config.ts and the paths in public/manifest.webmanifest. */
export const BASE_PATH = '/jockey/';

export const SITE = {
  name: 'Jockey',
  /** Small muted line under the app name in the header (#160). */
  brandLine: 'from Horse Pocket',
  /** The full name for the About title and the install texts: "<App> from Horse Pocket" (#160). */
  fullName: 'Jockey from Horse Pocket',
  description: 'Jockey is a pocket set of calculators and quick reference charts: math, area and volume, satellite look angles and link budgets, RF, subnets, pinouts and more.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  builtWith: 'Built with help from AI tools.',
  credits: [
    { text: 'ITU-R P.676: basis for the approximate clear air loss', url: 'https://www.itu.int/rec/R-REC-P.676' },
    { text: 'PowerStream: wire gauge ampacity table', url: 'https://www.powerstream.com/Wire_Size.htm' },
    { text: 'RUCKUS ICX hardware guide: Brocade console port signals', url: 'https://docs.ruckuswireless.com/' },
    { text: 'Natural Earth: 1:110m land and country borders (public domain)', url: 'https://www.naturalearthdata.com/' },
  ],
  creditsNote: 'Reference values are typical. Check the maker’s documentation before you rely on one.',
} as const;
