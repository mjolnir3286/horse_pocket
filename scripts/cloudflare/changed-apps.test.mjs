import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APPS, changedApps, pinnedSnapshot, validateApps } from './changed-apps.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const script = path.join(root, 'scripts/cloudflare/changed-apps.mjs');
const readRepo = (p) => readFileSync(path.join(root, p), 'utf8');

// Couch pins 0.30.0; every other app pins 0.29.2.
const pins = { couch: '0.30.0' };
const readText = (p) => {
  const app = /^apps\/([^/]+)\/package\.json$/.exec(p)?.[1];
  if (!app || !APPS.includes(app)) throw new Error(`missing ${p}`);
  return JSON.stringify({ dependencies: { '@hp/shared': `file:../../packages/shared/published/${pins[app] ?? '0.29.2'}` } });
};

test('the 15 subdomain apps are listed', () => {
  assert.equal(APPS.length, 15);
  for (const app of APPS) assert.ok(pinnedSnapshot(app, readRepo), `${app} pins a published snapshot`);
});

test('an app folder change deploys only that app', () => {
  assert.deepEqual(changedApps(['apps/couch/src/App.tsx'], readText), ['couch']);
  assert.deepEqual(changedApps(['apps/stall/package.json', 'apps/bleat/index.html'], readText), ['bleat', 'stall']);
});

test('other app folders, like the relay or portal, deploy nothing', () => {
  assert.deepEqual(changedApps(['apps/couch-relay/src/index.ts', 'apps/portal/src/apps.ts', 'docs/x.md'], readText), []);
});

test('a shared snapshot change deploys the apps that pin it', () => {
  assert.deepEqual(changedApps(['packages/shared/published/0.30.0/dist/index.js'], readText), ['couch']);
  const others = APPS.filter((a) => a !== 'couch');
  assert.deepEqual(changedApps(['packages/shared/published/0.29.2/package.json'], readText), others);
});

test('a new snapshot no app pins yet deploys nothing', () => {
  assert.deepEqual(changedApps(['packages/shared/published/0.31.0/dist/index.js'], readText), []);
});

test('snapshot versions match whole folder names only', () => {
  assert.deepEqual(changedApps(['packages/shared/published/0.30.0-beta/x.js'], readText), []);
});

test('workflow and subdomain script changes deploy every app', () => {
  for (const f of [
    '.github/workflows/deploy-cloudflare-pages.yml',
    '.github/workflows/app-build.yml',
    'scripts/cloudflare/bridge.mjs',
    'scripts/cloudflare/migrate-receiver/receiver.mjs',
  ]) {
    assert.deepEqual(changedApps([f, 'apps/couch/src/App.tsx'], readText), APPS, f);
  }
});

test('changes to tests under scripts/cloudflare deploy nothing on their own', () => {
  assert.deepEqual(changedApps(['scripts/cloudflare/subdomain.test.mjs'], readText), []);
  assert.deepEqual(
    changedApps(['scripts/cloudflare/bridge.test.mjs', 'scripts/cloudflare/changed-apps.test.mjs', 'scripts/cloudflare/migrate-receiver.test.mjs'], readText),
    [],
  );
  assert.deepEqual(changedApps(['scripts/cloudflare/subdomain.test.mjs', 'apps/loft/src/App.tsx'], readText), ['loft']);
  // Other files under scripts/cloudflare still deploy every app.
  assert.deepEqual(changedApps(['scripts/cloudflare/subdomain.test.mjs', 'scripts/cloudflare/bridge.mjs'], readText), APPS);
  assert.deepEqual(changedApps(['scripts/cloudflare/bridge/page.mjs'], readText), APPS);
});

test('validateApps keeps known names in order and rejects anything else', () => {
  assert.deepEqual(validateApps('["wad","couch"]'), ['couch', 'wad']);
  assert.deepEqual(validateApps('[]'), []);
  for (const bad of ['', 'not json', '"couch"', '["portal"]', '["couch; rm -rf /"]', '["../couch"]', '[1]', '[null]']) {
    assert.throws(() => validateApps(bad), undefined, bad);
  }
});

function run(args, env = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'cf-changed-'));
  const out = path.join(dir, 'out');
  const stdout = execFileSync(process.execPath, [script, ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: '', ...env },
  });
  let outputs = '';
  try { outputs = readFileSync(out, 'utf8'); } catch { outputs = ''; }
  return { stdout, outputs };
}

test('plan without a usable base deploys every app', () => {
  for (const base of ['', '0000000000000000000000000000000000000000', 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef']) {
    const { outputs } = run(['plan', '--base', base, '--head', 'HEAD']);
    assert.equal(outputs, `apps=${JSON.stringify(APPS)}\nhas-apps=true\n`, base);
  }
});

test('plan diffs a real base commit', () => {
  const { outputs } = run(['plan', '--base', 'HEAD', '--head', 'HEAD']);
  assert.equal(outputs, 'apps=[]\nhas-apps=false\n');
});

test('names prints the validated apps and fails on an unknown one', () => {
  assert.equal(run(['names'], { APPS: '["turn","bleat"]' }).stdout, 'bleat\nturn\n');
  assert.throws(() => run(['names'], { APPS: '["evil"]' }));
});
