/** Site title, credits, and maker info. Replace the placeholders. */

/** Lowercase, no spaces. Prefix for storage keys (`my-app_*`) and caches (`my-app-*`). Must match PREFIX in public/sw.js. */
export const APP_ID = 'my-app';

/** Where the app is served. Must match `base` in vite.config.ts and the paths in public/manifest.webmanifest. */
export const BASE_PATH = '/my-app/';

export const SITE = {
  name: 'My App',
  /** Small muted line under the app name in the header (#160). */
  brandLine: 'from Horse Pocket',
  /** The full name for the About title and the install texts: "<App> from Horse Pocket" (#160). */
  fullName: 'My App from Horse Pocket',
  description: 'One or two plain sentences about what this app does. No account; everything stays on your device.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Your Name',
  makerUrl: 'https://github.com/your-github-name',
  devNotice: 'These apps are in active development, so expect occasional bugs and changes.',
  credits: [{ text: 'Icons: Lucide (ISC)', url: 'https://lucide.dev' }],
  disclaimer: 'My App is for general information only. Replace this with the disclaimer that fits what the app does.',
} as const;

/** Shown on the first-visit notice. Say plainly what personal or health information this app handles. */
export const LEGAL_DETAILS =
  'This app saves what you enter on this device only. Replace this with a plain description of the information it handles.';
