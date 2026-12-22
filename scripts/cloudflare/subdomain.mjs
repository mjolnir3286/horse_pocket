// Vite plugin for the Cloudflare Pages subdomain pilot (#228). It does nothing unless HP_SUBDOMAIN=1,
// so the normal GitHub Pages build of an app is unchanged. With it, the app is built for the root of
// its own subdomain, and dist/ gains the Cloudflare _headers file and the /migrate receiver.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const PORTAL_URL = 'https://horsepocket.com/';
const RECEIVER = new URL('./migrate-receiver/', import.meta.url);
const MIGRATE_CSP = "default-src 'none'; script-src 'self'; style-src 'self'; frame-ancestors https://horsepocket.com";

export const HEADERS = [
  '/*',
  '  X-Content-Type-Options: nosniff',
  '  Referrer-Policy: same-origin',
  '',
  '/migrate',
  '  Content-Security-Policy: ' + MIGRATE_CSP,
  '',
  '/migrate/*',
  '  Content-Security-Policy: ' + MIGRATE_CSP,
  '',
].join('\n');

/** Replaces text that must be there exactly once, so a changed source file fails the build. */
function replaceOnce(text, find, replacement, file) {
  if (text.split(find).length !== 2) throw new Error(file + ': expected exactly one "' + find.trim() + '"');
  return text.replace(find, () => replacement);
}

/** src/config/site.ts for the subdomain: the app at '/', and portal links back to horsepocket.com. */
export function rewriteSite(code, appId) {
  const based = replaceOnce(code, "export const BASE_PATH = '/" + appId + "/';", "export const BASE_PATH = '/';", 'site.ts');
  return replaceOnce(based, "portalUrl: '../',", "portalUrl: '" + PORTAL_URL + "',", 'site.ts');
}

/** manifest.webmanifest with its /<appId>/ paths moved to the root. */
export function rewriteManifest(text, appId) {
  const manifest = JSON.parse(text);
  const root = (value) => {
    if (!value.startsWith('/' + appId + '/')) throw new Error('manifest.webmanifest: unexpected path ' + value);
    return value.slice(appId.length + 1);
  };
  manifest.start_url = root(manifest.start_url);
  manifest.scope = root(manifest.scope);
  for (const icon of manifest.icons) icon.src = root(icon.src);
  return JSON.stringify(manifest, null, 2) + '\n';
}

/**
 * sw.js with /migrate left to the network, so it is never served or cached as the app shell. The line
 * goes after the worker's same-origin check: "sameOrigin(url)" in most apps, "url.origin" in Couch.
 */
export function rewriteServiceWorker(code) {
  const lines = ['  if (!sameOrigin(url)) return;\n', '  if (url.origin !== self.location.origin) return;\n'];
  const bypass = "  if (url.pathname === '/migrate' || url.pathname.startsWith('/migrate/')) return;\n";
  const found = lines.filter((line) => code.includes(line));
  if (found.length !== 1) throw new Error('sw.js: expected exactly one same-origin check');
  return replaceOnce(code, found[0], found[0] + bypass, 'sw.js');
}

const escapeHtml = (text) => text.replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';');

/** The three files under dist/migrate/. */
export function receiverFiles(config) {
  const read = (name) => readFileSync(new URL(name, RECEIVER), 'utf8');
  const script = replaceOnce(
    read('receiver.mjs'),
    'const CONFIG = null; /* HP_MIGRATE_CONFIG */',
    'const CONFIG = ' + JSON.stringify(config) + ';',
    'receiver.mjs'
  );
  const html = read('index.html')
    .replaceAll('{{appName}}', () => escapeHtml(config.appName))
    .replaceAll('{{appUrl}}', () => escapeHtml(config.appUrl));
  return { 'migrate/index.html': html, 'migrate/migrate.js': script, 'migrate/migrate.css': read('migrate.css') };
}

/** config is the app's subdomain.json. */
export function hpSubdomain(config, env = process.env) {
  if (env.HP_SUBDOMAIN !== '1') return [];
  let siteFile;
  let outDir;
  let siteRewritten = false;
  return {
    name: 'hp-subdomain',
    enforce: 'pre',
    config: () => ({ base: '/' }),
    configResolved(resolved) {
      siteFile = path.posix.join(resolved.root, 'src/config/site.ts');
      outDir = path.resolve(resolved.root, resolved.build.outDir);
    },
    transform(code, id) {
      if (id !== siteFile) return null;
      siteRewritten = true;
      return { code: rewriteSite(code, config.appId), map: null };
    },
    generateBundle() {
      const files = { _headers: HEADERS, ...receiverFiles(config) };
      for (const [fileName, source] of Object.entries(files)) this.emitFile({ type: 'asset', fileName, source });
    },
    // The public/ files are already in dist/ here. The checked-in copies are not touched.
    writeBundle() {
      if (!siteRewritten) throw new Error('hp-subdomain: src/config/site.ts was not rewritten');
      const edit = (name, change) => {
        const file = path.join(outDir, name);
        writeFileSync(file, change(readFileSync(file, 'utf8')));
      };
      edit('manifest.webmanifest', (text) => rewriteManifest(text, config.appId));
      edit('sw.js', rewriteServiceWorker);
    },
  };
}
