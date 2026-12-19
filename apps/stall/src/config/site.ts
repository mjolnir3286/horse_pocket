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
  description: 'Stall keeps your list of things coming up, one-off or repeating, short- or long-term, like renewals, maintenance, or bills, so you can see them at a glance. No account; everything stays on your device.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
} as const;
