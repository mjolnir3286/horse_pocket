export interface PortalApp {
  id: string;
  name: string;
  path: string;
  category: string;
  description: string;
  blurb: string;
  cta: string;
}

/** A Portal tile: the app's own portal.json plus its favicon.svg, bundled as a hashed asset URL. */
export interface PortalTile extends PortalApp {
  iconUrl: string;
}

export const PORTAL_META = {
  title: 'Horse Pocket',
  intro:
    "Try an app! They're free, don't require an account, and don't collect or send your data.",
  makerName: 'Horse Pocket',
  makerUrl: 'https://github.com/mjolnir3286/horse_pocket',
  builtWith: 'Built with help from AI tools.',
  devNotice:
    'These apps are in active development and may contain bugs or be changed or removed without warning. Back up your data regularly.',
  reportIssueUrl:
    'https://github.com/mjolnir3286/horse_pocket/issues/new?title=Feedback%3A%20',
  reportIssueLabel: 'Report an issue',
  reportIssueNote:
    'Posting an issue to a GitHub repository requires a GitHub account. Posts are public. Do not post personal information.',
} as const;

// Each app under apps/ is the source of truth for its own tile (#341): apps/<app>/portal.json
// holds the text, and apps/<app>/public/favicon.svg is the icon. Vite finds them at build time,
// so a new app folder with both files gets a tile without editing the Portal.
const metadataModules = import.meta.glob<Partial<PortalApp>>('../../../apps/*/portal.json', {
  eager: true,
  import: 'default',
});
const iconModules = import.meta.glob<string>('../../../apps/*/public/favicon.svg', {
  eager: true,
  query: '?url',
  import: 'default',
});

const folderOf = (file: string) => file.split('/').at(-2) ?? '';

const REQUIRED_TEXT = ['id', 'name', 'path', 'blurb', 'category', 'description', 'cta'] as const;

function readApp(file: string, meta: Partial<PortalApp>): PortalTile {
  const folder = folderOf(file);
  for (const key of REQUIRED_TEXT) {
    if (typeof meta[key] !== 'string' || meta[key] === '') {
      throw new Error(`${file}: "${key}" must be a non-empty string.`);
    }
  }
  const iconEntry = Object.entries(iconModules).find(([iconFile]) => iconFile.split('/').at(-3) === folder);
  if (!iconEntry) throw new Error(`${file}: apps/${folder}/public/favicon.svg is missing.`);
  return {
    id: meta.id!,
    name: meta.name!,
    path: meta.path!,
    category: meta.category!,
    description: meta.description!,
    blurb: meta.blurb!,
    cta: meta.cta!,
    iconUrl: iconEntry[1],
  };
}

/** Portal tiles in default alphabetical order by app name (#333). */
export const PORTAL_APPS: readonly PortalTile[] = Object.entries(metadataModules)
  .filter(([file]) => folderOf(file) !== 'portal')
  .map(([file, meta]) => readApp(file, meta))
  .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.id.localeCompare(b.id));
