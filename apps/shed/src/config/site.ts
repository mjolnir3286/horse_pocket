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
    'Shed keeps a simple daily food log against a calorie target. Add foods by scanning a label or a barcode, searching by name, or typing them in. No account; everything stays on your device.',
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  devNotice: 'These apps are in active development, so expect occasional bugs and changes.',
  credits: [
    { text: 'Label reading: Tesseract.js (Apache 2.0)', url: 'https://github.com/naptha/tesseract.js' },
    { text: 'Food data: USDA FoodData Central', url: 'https://fdc.nal.usda.gov/' },
    { text: 'Icons: Lucide (ISC)', url: 'https://lucide.dev' },
  ],
  formulaNote: 'Daily target: Mifflin-St Jeor equation with standard activity factors.',
  disclaimer:
    'Shed gives estimates for general information, not medical or nutrition advice. Talk to a doctor or registered dietitian before big changes, especially if you are pregnant, under 18, or have a health condition.',
} as const;

/** Shown on the first-visit notice. */
export const LEGAL_DETAILS =
  'Shed saves your profile, saved foods, meal plans, and food log on this device only. It reads labels on your device and never sends photos. Food search sends only the words you type or the barcode number, through Horse Pocket, to USDA FoodData Central. It is not medical or nutrition advice. The Journal is not medical advice or a reminder system, and its entries stay on this device.';
