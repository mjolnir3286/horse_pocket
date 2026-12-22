/** Site title, credits, and maker info. */

/** Lowercase, no spaces. Prefix for storage keys (`founding_*`) and caches (`founding-*`). Must match PREFIX in public/sw.js. */
export const APP_ID = 'founding';

/** Where the app is served. Must match `base` in vite.config.ts and the paths in public/manifest.webmanifest. */
export const BASE_PATH = '/founding/';

export const SITE = {
  name: 'Founding',
  /** Small muted line under the app name in the header (#160). */
  brandLine: 'from Horse Pocket',
  /** The full name for the About title and the install texts: "<App> from Horse Pocket" (#160). */
  fullName: 'Founding from Horse Pocket',
  description: "Founding is for reading and studying the founding documents of the United States: a passage a day, the charters and ratification debate, a timeline, and your own notes and bookmarks.",
  portalName: 'Horse Pocket',
  portalUrl: '../',
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  builtWith: 'Built with help from AI tools.',
  credits: [
    { text: 'National Archives: Declaration, Constitution, Amendments, Articles, Northwest Ordinance, Virginia Declaration, Code of Conduct', url: 'https://www.archives.gov/founding-docs' },
    { text: 'Project Gutenberg: The Federalist Papers and Cato III', url: 'https://www.gutenberg.org/ebooks/1404' },
    { text: 'Constitution Society: Brutus, Centinel, Federal Farmer', url: 'https://constitution.org/' },
    { text: "Elliot's Debates, via the Online Library of Liberty: Patrick Henry", url: 'https://oll.libertyfund.org/' },
    { text: 'Avalon Project, Yale Law School: Mayflower Compact, Farewell Address', url: 'https://avalon.law.yale.edu/' },
    { text: 'Wikisource: Gettysburg Address (Bliss copy), Articles signatures', url: 'https://en.wikisource.org/' },
  ],
  creditsNote: 'All texts are in the public domain.',
} as const;
