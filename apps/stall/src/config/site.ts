/** Site title, credits, and maker info. */

/** Lowercase, no spaces. Prefix for storage keys (`stall_*`) and caches (`stall-*`). Must match PREFIX in public/sw.js. */
export const APP_ID = 'stall';

/** Where the app is served. Must match `base` in vite.config.ts and the paths in public/manifest.webmanifest. */
export const BASE_PATH = '/stall/';

export const SITE = {
  name: 'Stall',
  /** Small muted line under the app name in the header (#160). */
  brandLine: 'from Horse Pocket',
  /** The full name for the About title and the install texts: "<App> from Horse Pocket" (#160). */
  fullName: 'Stall from Horse Pocket',
  description: 'Stall keeps a list of things coming up, one-off or repeating, like renewals, maintenance and bills, and sends them to your calendar app. No account; everything stays on your device.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  devNotice: 'These apps are in active development, so expect occasional bugs and changes.',
  credits: [{ text: 'Icons: Lucide (ISC)', url: 'https://lucide.dev' }],
  disclaimer: 'Stall sends events to your calendar one way. Check the date, repeat and reminder in your calendar app after adding an event.',
} as const;

/** Shown on the first-visit notice. Say plainly what personal or health information this app handles. */
export const LEGAL_DETAILS =
  'Stall saves your events on this device only. An event leaves the app only when you add it to your calendar.';
