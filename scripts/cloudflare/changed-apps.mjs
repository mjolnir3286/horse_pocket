// Works out which apps deploy-cloudflare-pages.yml builds and deploys for a push to main, so only
// the apps that changed are deployed. Plain Node, no dependencies, like scripts/ci/apps.mjs.
//
//   node scripts/cloudflare/changed-apps.mjs plan --base <sha> --head <sha>   apps whose inputs changed, and the portal
//   node scripts/cloudflare/changed-apps.mjs names                           validated app names, one per line
//
// `plan` writes the `apps` (JSON array), `has-apps`, `portal`, and `deploy` (true/false) outputs inside GitHub Actions.
// `deploy` is true when an app or the portal is deployed, so the deploy job runs and asks for approval.
// `names` reads the APPS environment variable (the `apps` output) and checks every name against the
// list below before printing it, so nothing unchecked reaches the shell or wrangler.
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const APPS = [
  'bleat', 'couch', 'founding', 'handkerchief', 'jockey', 'leaf', 'loft', 'pffft', 'shed',
  'sift', 'stable', 'stall', 'tencryption', 'turn', 'vibeco', 'wad',
];

// A change to any of these can change every subdomain build or deploy.
const GLOBAL_INPUTS = [
  '.github/workflows/deploy-cloudflare-pages.yml',
  '.github/workflows/app-build.yml',
  'scripts/cloudflare',
];

// The portal's inputs: its folder, the shared snapshot it pins, every app's portal.json and favicon.svg
// (its tiles are built from them), and the deploy files.
export const PORTAL = 'portal';
const PORTAL_INPUTS = [
  'apps/portal',
  '.github/workflows/deploy-cloudflare-pages.yml',
  '.github/workflows/app-build.yml',
  'scripts/cloudflare',
];
const PORTAL_TILE_INPUT = /^apps\/(?!portal\/)[^/]+\/(portal\.json|public\/favicon\.svg)$/;

const ZERO_SHA = /^0+$/;
const SHARED_SNAPSHOT = /^packages\/shared\/published\/([^/]+)(?:\/|$)/;

const touches = (file, input) => file === input || file.startsWith(`${input}/`);

// Tests under scripts/cloudflare only run in CI and aren't part of any deploy, so changing them alone deploys nothing.
const isCloudflareTest = (file) => file.startsWith('scripts/cloudflare/') && file.endsWith('.test.mjs');

// Files that exist only for tests, so users never receive them. Proven by the repo:
// no app code imports a *.test.* file, every app tsconfig excludes src/**/*.test.ts,
// apps/portal/test and apps/*/test-browser are used only by tests, Loft's
// src/lib/fixtures is read only by tests, and Turn's src/lib/testRandom.ts is
// imported only by tests and excluded from its tsconfig.
const TEST_ONLY = [
  /\.(test|spec)\.[^/]+$/,
  /^apps\/[^/]+\/(test|tests|__tests__|test-browser)\//,
  /^apps\/loft\/src\/lib\/fixtures\//,
  /^apps\/turn\/src\/lib\/testRandom\.ts$/,
];
export const isTestOnly = (file) => TEST_ONLY.some((re) => re.test(file));

/** The published @hp/shared snapshot folder an app pins, e.g. packages/shared/published/0.29.2, or ''. */
export function pinnedSnapshot(app, readText) {
  let pkg;
  try {
    pkg = JSON.parse(readText(`apps/${app}/package.json`));
  } catch {
    return '';
  }
  for (const group of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    const spec = pkg[group]?.['@hp/shared'];
    if (typeof spec !== 'string' || !spec.startsWith('file:')) continue;
    const resolved = path.posix.normalize(path.posix.join('apps', app, spec.slice(5)));
    if (resolved.startsWith('packages/shared/published/')) return resolved;
  }
  return '';
}

/** Apps to build and deploy for these changed files, in the order of APPS. */
export function changedApps(changedFiles, readText) {
  const files = changedFiles.filter((f) => !isCloudflareTest(f));
  if (files.some((f) => GLOBAL_INPUTS.some((input) => touches(f, input)))) return [...APPS];
  const snapshots = new Set(
    files.map((f) => SHARED_SNAPSHOT.exec(f)?.[1]).filter(Boolean).map((v) => `packages/shared/published/${v}`),
  );
  return APPS.filter(
    (app) =>
      // portal.json only builds the app's Portal tile; portalChanged() picks it up.
      files.some((f) => touches(f, `apps/${app}`) && f !== `apps/${app}/portal.json` && !isTestOnly(f)) ||
      (snapshots.size > 0 && snapshots.has(pinnedSnapshot(app, readText))),
  );
}

/** True when the portal should be built and deployed for these changed files. */
export function portalChanged(changedFiles, readText) {
  const files = changedFiles.filter((f) => !isCloudflareTest(f));
  const snapshot = pinnedSnapshot(PORTAL, readText);
  return files.some(
    (f) =>
      (PORTAL_INPUTS.some((input) => touches(f, input)) && !isTestOnly(f)) ||
      PORTAL_TILE_INPUT.test(f) ||
      (snapshot !== '' && touches(f, snapshot)),
  );
}

/** Parses the `apps` output and returns the names, failing on anything that isn't a known app. */
export function validateApps(json) {
  let list;
  try {
    list = JSON.parse(json ?? '');
  } catch {
    throw new Error('The apps list is not valid JSON.');
  }
  if (!Array.isArray(list)) throw new Error('The apps list is not an array.');
  for (const name of list) {
    if (typeof name !== 'string' || !APPS.includes(name)) throw new Error(`Unknown app in the apps list: ${JSON.stringify(name)}`);
  }
  return APPS.filter((app) => list.includes(app));
}

// ---- CLI ----

function git(root, ...args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function arg(argv, name) {
  const i = argv.indexOf(name);
  return i === -1 ? undefined : argv[i + 1];
}

function writeOutputs(apps, portal, reason) {
  const json = JSON.stringify(apps);
  console.log(`apps: ${apps.join(', ') || '(none)'}${reason ? ` (${reason})` : ''}`);
  console.log(`portal: ${portal ? 'deploy' : 'unchanged'}`);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `apps=${json}\nhas-apps=${apps.length > 0 ? 'true' : 'false'}\nportal=${portal ? 'true' : 'false'}\ndeploy=${apps.length > 0 || portal ? 'true' : 'false'}\n`,
    );
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    const list = apps.length ? apps.map((a) => `- \`${a}\``).join('\n') : '_No app changed._';
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Apps to deploy${reason ? ` (${reason})` : ''}\n\n${list}\n\nPortal: ${portal ? 'deploy' : 'unchanged'}\n`);
  }
}

function main(argv) {
  const [command] = argv;
  const root = process.cwd();

  if (command === 'plan') {
    const base = arg(argv, '--base');
    const head = arg(argv, '--head') || 'HEAD';
    let files = null;
    let reason = '';
    if (!base || ZERO_SHA.test(base)) {
      reason = 'no base commit, deploying every app';
    } else {
      try {
        git(root, 'cat-file', '-e', `${base}^{commit}`);
        files = git(root, 'diff', '--no-renames', '--name-only', base, head).split('\n').filter(Boolean);
      } catch {
        reason = 'could not diff against the base, deploying every app';
      }
    }
    if (files === null) {
      writeOutputs([...APPS], true, reason);
      return;
    }
    console.log(`${files.length} changed file(s)`);
    const readText = (p) => readFileSync(path.join(root, p), 'utf8');
    writeOutputs(changedApps(files, readText), portalChanged(files, readText), reason);
  } else if (command === 'names') {
    for (const app of validateApps(process.env.APPS)) console.log(app);
  } else {
    console.error('Usage: changed-apps.mjs plan --base <sha> --head <sha> | names');
    process.exit(2);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
