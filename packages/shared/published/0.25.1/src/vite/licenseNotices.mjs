/**
 * Vite plugin that writes the license notices of the third-party packages bundled into an app to
 * `licenses.txt` in the build (#248). MIT, ISC, BSD and Apache-2.0 ask for the notice to go with
 * every copy of the code, and the build strips license comments from the JS. Build only.
 *
 * Packages are found from the modules that end up in the bundle. Files copied to `public/` from a
 * package (such as Tesseract's worker and cores) aren't bundled: list those packages in `extra`.
 *
 * Kept as plain .mjs so Node can load it from node_modules when it reads vite.config.ts.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const LICENSE_FILE = /^(licen[cs]e|copying|notice)(\.(md|txt|markdown))?$/i;
const RULE = '-'.repeat(72);

/** The package folder a module id belongs to, or null for the app's own code. Pure. */
export function packageRootOf(id) {
  const clean = String(id).replace(/^\0/, '').split('?')[0].replace(/\\/g, '/');
  const at = clean.lastIndexOf('/node_modules/');
  if (at < 0) return null;
  const rest = clean.slice(at + '/node_modules/'.length).split('/');
  const parts = rest[0]?.startsWith('@') ? rest.slice(0, 2) : rest.slice(0, 1);
  if (parts.length === 0 || parts.some((p) => !p) || parts[0] === '.vite') return null;
  return clean.slice(0, at + '/node_modules/'.length) + parts.join('/');
}

/** Reads a package's name, version, license field and license files. */
export function readPackage(dir) {
  let pkg = {};
  try {
    pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  } catch {
    return null;
  }
  const license = typeof pkg.license === 'string' ? pkg.license : typeof pkg.license?.type === 'string' ? pkg.license.type : 'UNKNOWN';
  let texts = [];
  try {
    texts = readdirSync(dir)
      .filter((f) => LICENSE_FILE.test(f))
      .sort()
      .map((f) => readFileSync(join(dir, f), 'utf8').trim());
  } catch {
    // no readable files
  }
  return { name: String(pkg.name ?? dir), version: String(pkg.version ?? ''), license, texts };
}

/** The text of licenses.txt. Pure: packages sorted by name, each once. */
export function formatNotices(appName, packages) {
  const seen = new Map();
  for (const p of packages) seen.set(`${p.name}@${p.version}`, p);
  const list = [...seen.values()].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const head = `Third-party software in ${appName}\n\n${appName} includes the open-source packages below. Their license notices follow.\n`;
  const blocks = list.map((p) => {
    const body = p.texts.length > 0 ? p.texts.join('\n\n') : `No license file is included in this package. Its license is ${p.license}.`;
    return `${p.name} ${p.version}\nLicense: ${p.license}\n\n${body}\n`;
  });
  return [head, ...blocks].join(`\n${RULE}\n\n`);
}

/**
 * @param {{ appName: string, fileName?: string, extra?: string[] }} options
 *   `extra`: names of packages whose files the app copies into its build without bundling them.
 */
export function licenseNotices({ appName, fileName = 'licenses.txt', extra = [] }) {
  let root = process.cwd();
  return {
    name: 'horse-pocket-license-notices',
    apply: 'build',
    configResolved(config) {
      root = config.root;
    },
    generateBundle(_options, bundle) {
      const dirs = new Set();
      for (const file of Object.values(bundle)) {
        if (file.type !== 'chunk') continue;
        for (const id of file.moduleIds ?? Object.keys(file.modules ?? {})) {
          const dir = packageRootOf(id);
          if (dir) dirs.add(dir);
        }
      }
      for (const name of extra) {
        const dir = join(root, 'node_modules', name);
        if (!existsSync(join(dir, 'package.json'))) this.error(`licenseNotices: ${name} is not installed`);
        dirs.add(dir);
      }
      const packages = [...dirs].map(readPackage).filter((p) => p !== null);
      this.emitFile({ type: 'asset', fileName, source: formatNotices(appName, packages) });
    },
  };
}
