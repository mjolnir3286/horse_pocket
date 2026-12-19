// Per-app CI planning for the workflows (#161). Reads .github/ci-apps.json and decides
// which apps need to build, test, and deploy. Plain Node, no dependencies, so the
// `changes` job can run it before anything is installed.
//
//   node scripts/ci/apps.mjs changed --base <sha> --head <sha>   apps whose inputs changed
//   node scripts/ci/apps.mjs all [--keys]                        every app (deploy; --keys adds cache keys)
//   node scripts/ci/apps.mjs assemble --artifacts <dir> --out <dir>   build the Pages site folder
//
// `changed` and `all` print the matrix and, inside GitHub Actions, write the `matrix`
// and `any` outputs.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ZERO_SHA = /^0+$/;

export function loadManifest(file) {
  const raw = JSON.parse(readFileSync(file, 'utf8'));
  const defaults = raw.defaults ?? {};
  const apps = raw.apps.map((app) => {
    const merged = { ...defaults, ...app };
    return {
      name: merged.name,
      path: merged.path,
      install: merged.install ?? '',
      test: merged.test ?? '',
      build: merged.build ?? '',
      output: merged.output,
      extraInputs: merged.extraInputs ?? [],
      // site: folder under the Pages root ('' is the root), or null when the app is not published.
      site: merged.site ?? null,
      // filesCache: optional { path, keyFiles } inside the app, kept in the Actions cache between builds and keyed
      // on the keyFiles' contents. Bleat keeps its verified speech model files there (#154).
      filesCache: merged.filesCache ?? null,
    };
  });
  return { node: String(raw.node), globalInputs: raw.globalInputs ?? [], apps };
}

/** Folders an app depends on through `file:` dependencies, e.g. the frozen @hp/shared snapshot it pins. */
export function pinnedPaths(app, readText) {
  let pkg;
  try {
    pkg = JSON.parse(readText(`${app.path}/package.json`));
  } catch {
    return [];
  }
  const out = new Set();
  for (const group of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    for (const spec of Object.values(pkg[group] ?? {})) {
      if (typeof spec !== 'string' || !spec.startsWith('file:')) continue;
      const resolved = path.posix.normalize(path.posix.join(app.path, spec.slice(5)));
      if (!resolved.startsWith('..') && !path.posix.isAbsolute(resolved)) out.add(resolved);
    }
  }
  return [...out].sort();
}

/**
 * The Portal builds its tiles from each published app's portal.json and favicon.svg (#341), so those
 * files are Portal inputs too. Which apps are published comes from .github/ci-apps.json, already a
 * global input, so adding or removing an app rebuilds the Portal as well.
 */
export function portalAppInputs(manifest) {
  return manifest.apps
    .filter((app) => app.site !== null && app.site !== '' && app.name !== 'portal')
    .flatMap((app) => [`${app.path}/portal.json`, `${app.path}/public/favicon.svg`]);
}

/** Everything whose change must rebuild this app. */
export function inputPaths(manifest, app, readText) {
  // extraInputs: optional per-app list, e.g. live shared source that an app's tests import.
  const portalInputs = app.name === 'portal' ? portalAppInputs(manifest) : [];
  return [app.path, ...pinnedPaths(app, readText), ...(app.extraInputs ?? []), ...portalInputs, ...manifest.globalInputs];
}

const touches = (file, input) => file === input || file.startsWith(`${input.replace(/\/$/, '')}/`);

export function affectedApps(manifest, changedFiles, readText) {
  return manifest.apps.filter((app) =>
    inputPaths(manifest, app, readText).some((input) => changedFiles.some((f) => touches(f, input))),
  );
}

/** Cache key for an app's built output: changes whenever any input changes. */
export function cacheKey(manifest, app, readText, objectHash) {
  const lines = inputPaths(manifest, app, readText)
    .sort()
    .map((p) => `${p}=${objectHash(p)}`);
  lines.push(`node=${manifest.node}`, `build=${app.build}`, `install=${app.install}`, `test=${app.test}`);
  const digest = createHash('sha256').update(lines.join('\n')).digest('hex').slice(0, 20);
  return `hp-app-${app.name}-${digest}`;
}

/** Cache key for an app's filesCache: changes only when its keyFiles change. '' when the app has none. */
export function filesCacheKey(app, readText) {
  if (!app.filesCache) return '';
  const hash = createHash('sha256');
  for (const f of [...app.filesCache.keyFiles].sort()) {
    let body = '';
    try {
      body = readText(`${app.path}/${f}`);
    } catch {
      body = 'missing';
    }
    hash.update(`${f}\n${body}\n`);
  }
  return `hp-files-${app.name}-${hash.digest('hex').slice(0, 20)}`;
}

export function matrixEntry(manifest, app, key = '', readText = null) {
  return {
    name: app.name,
    path: app.path,
    node: manifest.node,
    install: app.install,
    test: app.test,
    build: app.build,
    output: app.output,
    site: app.site,
    cacheKey: key,
    filesCachePath: app.filesCache ? `${app.path}/${app.filesCache.path}` : '',
    filesCacheKey: app.filesCache && readText ? filesCacheKey(app, readText) : '',
  };
}

/**
 * Copy each app's built output into the Pages folder. The root app (site '') goes first so
 * the others land inside it. Throws instead of publishing a site with a missing or empty app.
 */
export function assembleSite(manifest, artifactsDir, outDir) {
  const apps = manifest.apps.filter((a) => a.site !== null).sort((a, b) => a.site.length - b.site.length);
  if (!apps.some((a) => a.site === '')) throw new Error('No app is published at the site root.');
  mkdirSync(outDir, { recursive: true });
  for (const app of apps) {
    const src = path.join(artifactsDir, `site-${app.name}`);
    if (!existsSync(src) || !statSync(src).isDirectory()) throw new Error(`Missing build output for ${app.name}: ${src}`);
    if (!existsSync(path.join(src, 'index.html'))) throw new Error(`Build output for ${app.name} has no index.html`);
    const dest = path.join(outDir, app.site);
    if (app.site !== '' && existsSync(dest)) throw new Error(`${dest} already exists; ${app.name} would overwrite it`);
    cpSync(src, dest, { recursive: true });
  }
  return apps.map((a) => a.name);
}

// ---- CLI ----

function git(root, ...args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function writeOutputs(entries, reason) {
  const matrix = JSON.stringify({ include: entries });
  const any = entries.length > 0 ? 'true' : 'false';
  console.log(`apps: ${entries.map((e) => e.name).join(', ') || '(none)'}${reason ? ` (${reason})` : ''}`);
  console.log(`matrix: ${matrix}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `matrix=${matrix}\nany=${any}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const list = entries.length ? entries.map((e) => `- \`${e.name}\``).join('\n') : '_No app inputs changed; nothing to build._';
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Apps to build${reason ? ` (${reason})` : ''}\n\n${list}\n`);
  }
}

function arg(argv, name) {
  const i = argv.indexOf(name);
  return i === -1 ? undefined : argv[i + 1];
}

function main(argv) {
  const [command] = argv;
  const root = process.cwd();
  const manifest = loadManifest(path.join(root, '.github/ci-apps.json'));
  const readText = (p) => readFileSync(path.join(root, p), 'utf8');

  if (command === 'changed') {
    const base = arg(argv, '--base');
    const head = arg(argv, '--head') || 'HEAD';
    let files = null;
    let reason = '';
    if (!base || ZERO_SHA.test(base)) {
      reason = 'no base commit, building everything';
    } else {
      try {
        git(root, 'cat-file', '-e', `${base}^{commit}`);
        files = git(root, 'diff', '--no-renames', '--name-only', base, head).split('\n').filter(Boolean);
      } catch {
        reason = 'could not diff against the base, building everything';
      }
    }
    const apps = files === null ? manifest.apps : affectedApps(manifest, files, readText);
    if (files !== null) console.log(`${files.length} changed file(s)`);
    writeOutputs(apps.map((a) => matrixEntry(manifest, a, '', readText)), reason);
  } else if (command === 'all') {
    const keys = argv.includes('--keys');
    const objectHash = (p) => {
      try {
        return git(root, 'rev-parse', `HEAD:${p}`);
      } catch {
        return 'missing';
      }
    };
    const apps = manifest.apps.filter((a) => !argv.includes('--deploy') || a.site !== null);
    writeOutputs(apps.map((a) => matrixEntry(manifest, a, keys ? cacheKey(manifest, a, readText, objectHash) : '', readText)), 'all apps');
  } else if (command === 'assemble') {
    const names = assembleSite(manifest, arg(argv, '--artifacts'), arg(argv, '--out'));
    console.log(`Assembled ${names.join(', ')} into ${arg(argv, '--out')}`);
  } else {
    console.error('Usage: apps.mjs changed|all|assemble ...');
    process.exit(2);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
export const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
