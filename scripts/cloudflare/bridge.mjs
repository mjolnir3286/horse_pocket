// Builds the one-time bridge pages for the apps that moved to their own subdomains (#228).
// deploy.yml runs this after assembling the GitHub Pages site:
//   node scripts/cloudflare/bridge.mjs <site folder>
// In <site>/<app>/ the built app is replaced by the bridge. The icons and manifest stay, so an
// installed copy keeps its icon and scope. The app's source and subdomain build are not touched.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SOURCE = new URL('./bridge/', import.meta.url);
const RECEIVER = new URL('./migrate-receiver/receiver.mjs', import.meta.url);
const APPS_ROOT = fileURLToPath(new URL('../../apps/', import.meta.url));
const KEEP = new Set(['favicon.svg', 'icons', 'manifest.webmanifest']);

/**
 * How each moved app lays out its saved data, for the bridge's Export. The rest of its settings
 * come from apps/<app>/subdomain.json. version is the app's DATA_VERSION.
 */
/** Apps that launched on their subdomain. GitHub Pages does not serve them, and they get no bridge. */
export const SUBDOMAIN_ONLY = ['handkerchief', 'jockey', 'vibeco'];

export const BACKUP_LAYOUT = {
  // fields: one record per field. lists: ordered lists, one { position, value } record per item.
  // collections: one record per item, the item itself (order doesn't matter to the app).
  bleat: { version: 1, collections: { notes: 'notes', tags: 'tags' } },
  // Couch's small settings live in localStorage; its unprefixed preference keys are left out.
  couch: { version: 2, shape: 'couch' },
  founding: { version: 1, fields: 'fields', lists: ['bookmarks', 'highlights', 'notes'] },
  leaf: { version: 1, fields: 'leaf' },
  loft: { version: 2, shape: 'loft' },
  pffft: { version: 1, fields: 'fields', lists: ['creations'] },
  shed: { version: 1, shape: 'shed' },
  sift: { version: 1, fields: 'fields', lists: ['bookmarks', 'highlights', 'notes'] },
  // Stable keeps its settings as one document in the 'settings' store.
  stable: { version: 2, lists: ['people'], doc: 'settings' },
  stall: { version: 1, lists: ['events'], legacy: { store: 'data', key: 'doc', splitMark: 'split_v1' } },
  tencryption: { version: 2, fields: 'fields' },
  turn: { version: 1, fields: 'fields', lists: ['lists'], legacy: { store: 'data', key: 'doc', splitMark: 'split_v1' } },
  wad: {
    version: 1,
    fields: 'fields',
    lists: ['income', 'taxes', 'expenses'],
    rename: { income: 'incomeRows' },
    legacy: { store: 'data', key: 'doc', splitMark: 'split_v1' },
  },
};

export const bridgeCsp = (config) =>
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; frame-src " + new URL(config.appUrl).origin;

export function bridgeConfig(appId, appsRoot = APPS_ROOT) {
  const config = JSON.parse(readFileSync(path.join(appsRoot, appId, 'subdomain.json'), 'utf8'));
  return { ...config, backup: BACKUP_LAYOUT[appId] };
}

/** Replaces text that must be there exactly once, so a changed source file fails the build. */
function replaceOnce(text, find, replacement) {
  if (text.split(find).length !== 2) throw new Error('bridge: expected exactly one "' + find + '"');
  return text.replace(find, () => replacement);
}

const escapeHtml = (text) => text.replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';');

/** The files the bridge adds to <site>/<app>/. */
export function bridgeFiles(config) {
  const read = (url) => readFileSync(url, 'utf8');
  const fill = (text, values) => text.replace(/\{\{(\w+)\}\}/g, (all, name) => values[name] ?? all);
  const css = read(new URL('bridge.css', SOURCE));
  const receiver = read(RECEIVER);
  const page = replaceOnce(
    read(new URL('page.mjs', SOURCE)),
    'const CONFIG = null; /* HP_BRIDGE_CONFIG */',
    'const CONFIG = ' + JSON.stringify(config) + ';'
  );
  // The app's old service worker kept assets cache-first, so changed files need new URLs.
  const version = createHash('sha256').update(page).update(css).update(receiver).digest('hex').slice(0, 12);
  const script = replaceOnce(page, "'../migrate-receiver/receiver.mjs'", "'./receiver.js?v=" + version + "'");
  const html = fill(read(new URL('index.html', SOURCE)), {
    csp: bridgeCsp(config),
    appName: escapeHtml(config.appName),
    appUrl: escapeHtml(config.appUrl),
    version,
  });
  return {
    'index.html': html,
    'bridge.js': script,
    'bridge.css': css,
    'receiver.js': receiver,
    'sw.js': fill(read(new URL('sw.js', SOURCE)), { appName: config.appName, appId: config.appId }),
  };
}

export function writeBridges(siteDir, appsRoot = APPS_ROOT) {
  const appIds = Object.keys(BACKUP_LAYOUT);
  // Check everything first, so a wrong folder is left as it was.
  for (const appId of appIds) {
    for (const name of ['index.html', ...KEEP]) {
      const file = path.join(siteDir, appId, name);
      if (!existsSync(file)) throw new Error('bridge: missing ' + file);
    }
  }
  for (const appId of SUBDOMAIN_ONLY) {
    const dir = path.join(siteDir, appId);
    if (!existsSync(dir)) throw new Error('bridge: missing ' + dir);
  }
  for (const appId of appIds) {
    const dir = path.join(siteDir, appId);
    for (const name of readdirSync(dir)) {
      if (!KEEP.has(name)) rmSync(path.join(dir, name), { recursive: true, force: true });
    }
    for (const [name, contents] of Object.entries(bridgeFiles(bridgeConfig(appId, appsRoot)))) {
      writeFileSync(path.join(dir, name), contents);
    }
  }
  for (const appId of SUBDOMAIN_ONLY) {
    rmSync(path.join(siteDir, appId), { recursive: true, force: true });
  }
  return appIds;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw new Error('Usage: node scripts/cloudflare/bridge.mjs <site folder>');
  console.log('bridge pages: ' + writeBridges(process.argv[2]).join(', '));
}
