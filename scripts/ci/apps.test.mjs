import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { affectedApps, assembleSite, cacheKey, filesCacheKey, inputPaths, loadManifest, matrixEntry, pinnedPaths, portalAppInputs } from './apps.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const manifest = loadManifest(path.join(root, '.github/ci-apps.json'));

const pkg = (shared) => JSON.stringify({ dependencies: { '@hp/shared': `file:../../packages/shared/published/${shared}`, react: '^19.0.0' } });
const files = {
  'apps/portal/package.json': pkg('0.1.0'),
  'apps/couch/package.json': pkg('0.29.1'),
  'apps/wad/package.json': pkg('0.29.1'),
  'apps/shed/package.json': pkg('0.28.0'),
  'apps/loft/package.json': pkg('0.29.1'),
  'apps/couch-relay/package.json': JSON.stringify({ scripts: { test: 'node --test' } }),
};
const read = (p) => {
  if (!(p in files)) throw new Error(`ENOENT ${p}`);
  return files[p];
};
const names = (changed) => affectedApps(manifest, changed, read).map((a) => a.name);

test('pinnedPaths resolves file: dependencies and ignores registry ones', () => {
  const couch = manifest.apps.find((a) => a.name === 'couch');
  assert.deepEqual(pinnedPaths(couch, read), ['packages/shared/published/0.29.1']);
  const relay = manifest.apps.find((a) => a.name === 'couch-relay');
  assert.deepEqual(pinnedPaths(relay, read), []);
  assert.deepEqual(pinnedPaths(couch, () => { throw new Error('x'); }), []);
});

test('a change inside one app only affects that app', () => {
  assert.deepEqual(names(['apps/wad/src/App.tsx']), ['wad']);
  assert.deepEqual(names(['apps/couch/public/data/upcoming-releases.json']), ['couch']);
  assert.deepEqual(names(['apps/couch-relay/test/worker.test.js']), ['couch-relay']);
});

test('a pinned shared snapshot affects exactly the apps that pin it', () => {
  assert.deepEqual(names(['packages/shared/published/0.29.1/src/index.ts']).sort(), ['couch', 'loft', 'wad']);
  assert.deepEqual(names(['packages/shared/published/0.28.0/package.json']), ['shed']);
  assert.deepEqual(names(['packages/shared/published/0.1.0/package.json']), ['portal']);
});

test('shared source, an unpinned snapshot, docs, and the template affect no app', () => {
  assert.deepEqual(names(['packages/shared/published/0.29.0/package.json']), []);
  assert.deepEqual(names(['README.md', 'docs/BOT_GUIDE.md', 'CHANGELOG.md', 'templates/app/src/App.tsx']), []);
  assert.deepEqual(names([]), []);
});

test('a path that only shares a prefix with an app does not match it', () => {
  assert.deepEqual(names(['apps/couch-relay-extra/x.js', 'apps/couchy/x.js']), []);
  assert.deepEqual(names(['apps/couch-relay/x.js']), ['couch-relay']);
});

test('changing the pin in an app package.json affects that app', () => {
  assert.deepEqual(names(['apps/shed/package.json']), ['shed']);
});

test('workflow and script changes rebuild every app', () => {
  for (const f of ['.github/workflows/app-build.yml', '.github/workflows/pr-checks.yml', '.github/ci-apps.json', 'scripts/ci/apps.mjs']) {
    assert.equal(names([f]).length, manifest.apps.length, f);
  }
  assert.deepEqual(names(['.github/workflows/collect.yml', '.github/workflows/shared.yml']), []);
});

test('live shared source affects the apps whose tests import it, and no others', () => {
  assert.deepEqual(names(['packages/shared/src/core/migrate.ts']).sort(), ['couch', 'loft', 'shed']);
  for (const app of manifest.apps) {
    // Every app lists scripts/cloudflare, which its vite.config.ts imports (#228). Couch, Loft, and
    // Shed also list the live shared source their tests import.
    const expected = ['couch', 'loft', 'shed'].includes(app.name) ? ['packages/shared/src'] : [];
    if (!['portal', 'couch-relay'].includes(app.name)) expected.push('scripts/cloudflare');
    assert.deepEqual(app.extraInputs, expected, app.name);
  }
  // Every app whose test files import the live shared source must list it.
  const grep = execFileSync('git', ['grep', '-l', '-E', "packages/shared/src"], { cwd: root, encoding: 'utf8' })
    .split('\n').filter((f) => /^apps\//.test(f) && /\.test\.[cm]?[jt]sx?$/.test(f));
  const importing = [...new Set(grep.map((f) => f.split('/')[1]))].sort();
  assert.deepEqual(importing, ['couch', 'loft', 'shed']);
});

test('cache key follows the app, its pinned snapshot, and the global inputs', () => {
  const hashes = { 'apps/couch': 'a1', 'packages/shared/published/0.29.1': 'b1', '.github/workflows/app-build.yml': 'c1' };
  const key = (h) => cacheKey(manifest, manifest.apps.find((a) => a.name === 'couch'), read, (p) => h[p] ?? 'g');
  const base = key(hashes);
  assert.equal(base, key({ ...hashes }));
  assert.match(base, /^hp-app-couch-[0-9a-f]{20}$/);
  assert.notEqual(base, key({ ...hashes, 'apps/couch': 'a2' }));
  assert.notEqual(base, key({ ...hashes, 'packages/shared/published/0.29.1': 'b2' }));
  assert.notEqual(base, key({ ...hashes, '.github/workflows/app-build.yml': 'c2' }));
  assert.equal(base, key({ ...hashes, 'apps/wad': 'zzz' }));
});

test('the cache key also follows an app extraInputs path', () => {
  const shed = manifest.apps.find((a) => a.name === 'shed');
  const wad = manifest.apps.find((a) => a.name === 'wad');
  const k = (app, h) => cacheKey(manifest, app, read, (p) => h[p] ?? 'g');
  assert.notEqual(k(shed, {}), k(shed, { 'packages/shared/src': 's2' }));
  assert.equal(k(wad, {}), k(wad, { 'packages/shared/src': 's2' }));
});

test('the real manifest matches the repo', () => {
  const sites = new Set();
  for (const app of manifest.apps) {
    assert.ok(existsSync(path.join(root, app.path, 'package.json')), `${app.path}/package.json`);
    assert.ok(app.name && app.path === `apps/${app.name}`, `${app.name} path`);
    if (app.site !== null) {
      assert.ok(!sites.has(app.site), `duplicate site ${app.site}`);
      sites.add(app.site);
      assert.ok(app.build && app.output, `${app.name} is published, so it needs a build and output`);
    }
  }
  assert.ok(sites.has(''), 'one app is published at the site root');
  for (const input of manifest.globalInputs) assert.ok(existsSync(path.join(root, input)), input);
  // Every app folder with a package.json is either listed or deliberately absent.
  const listed = manifest.apps.map((a) => a.path);
  for (const dir of ['portal', 'couch', 'wad', 'shed', 'loft', 'turn', 'stall', 'couch-relay']) assert.ok(listed.includes(`apps/${dir}`), dir);
});

function fakeArtifacts(dir, spec) {
  for (const [app, fileMap] of Object.entries(spec)) {
    for (const [f, body] of Object.entries(fileMap)) {
      mkdirSync(path.dirname(path.join(dir, `site-${app}`, f)), { recursive: true });
      writeFileSync(path.join(dir, `site-${app}`, f), body);
    }
  }
}
const full = () => Object.fromEntries(['portal', 'couch', 'wad', 'shed', 'loft', 'turn', 'stall', 'bleat', 'leaf', 'pffft', 'tencryption', 'sift', 'stable', 'founding', 'jockey', 'handkerchief', 'vibeco'].map((n) => [n, { 'index.html': n, 'assets/a.js': n }]));

test('assembleSite puts the portal at the root and every other app in its folder', () => {
  const tmp = mkdtempSync(path.join(tmpdir(), 'hp-ci-'));
  fakeArtifacts(path.join(tmp, 'art'), { ...full(), portal: { 'index.html': 'portal', 'privacy/index.html': 'p', '.nojekyll': '' } });
  assembleSite(manifest, path.join(tmp, 'art'), path.join(tmp, 'www'));
  assert.equal(readFileSync(path.join(tmp, 'www/index.html'), 'utf8'), 'portal');
  assert.ok(existsSync(path.join(tmp, 'www/privacy/index.html')));
  assert.ok(existsSync(path.join(tmp, 'www/.nojekyll')));
  for (const n of ['couch', 'wad', 'shed', 'loft', 'turn', 'stall', 'bleat', 'leaf', 'pffft', 'tencryption', 'sift', 'stable', 'founding', 'jockey', 'handkerchief', 'vibeco']) assert.equal(readFileSync(path.join(tmp, `www/${n}/index.html`), 'utf8'), n);
  assert.ok(!existsSync(path.join(tmp, 'www/couch-relay')));
});

test('assembleSite refuses to publish a missing, empty, or clashing app', () => {
  const run = (spec) => {
    const tmp = mkdtempSync(path.join(tmpdir(), 'hp-ci-'));
    fakeArtifacts(path.join(tmp, 'art'), spec);
    return () => assembleSite(manifest, path.join(tmp, 'art'), path.join(tmp, 'www'));
  };
  const { shed, ...withoutShed } = full();
  assert.throws(run(withoutShed), /Missing build output for shed/);
  assert.throws(run({ ...full(), shed: { 'assets/a.js': 'x' } }), /no index.html/);
  assert.throws(run({ ...full(), portal: { 'index.html': 'p', 'wad/index.html': 'clash' } }), /would overwrite/);
});

test('the CLI picks apps from a real git diff and falls back to every app', () => {
  const tmp = mkdtempSync(path.join(tmpdir(), 'hp-ci-git-'));
  const run = (cmd, ...a) => execFileSync(cmd, a, { cwd: tmp, encoding: 'utf8', env: { ...process.env, GITHUB_OUTPUT: path.join(tmp, 'out') } });
  mkdirSync(path.join(tmp, '.github'));
  writeFileSync(path.join(tmp, '.github/ci-apps.json'), readFileSync(path.join(root, '.github/ci-apps.json')));
  for (const [p, body] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(tmp, p)), { recursive: true });
    writeFileSync(path.join(tmp, p), body);
  }
  run('git', 'init', '-q');
  run('git', '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'add', '-A');
  run('git', '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qm', 'one');
  const first = run('git', 'rev-parse', 'HEAD').trim();
  writeFileSync(path.join(tmp, 'apps/loft/x.ts'), '1');
  writeFileSync(path.join(tmp, 'README.md'), 'doc');
  run('git', '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'add', '-A');
  run('git', '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qm', 'two');
  const cli = path.join(root, 'scripts/ci/apps.mjs');
  const outputs = () => Object.fromEntries(readFileSync(path.join(tmp, 'out'), 'utf8').trim().split('\n').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
  const matrixNames = () => JSON.parse(outputs().matrix).include.map((e) => e.name);

  run('node', cli, 'changed', '--base', first, '--head', 'HEAD');
  assert.deepEqual(matrixNames(), ['loft']);
  assert.equal(outputs().any, 'true');

  writeFileSync(path.join(tmp, 'out'), '');
  run('node', cli, 'changed', '--base', 'HEAD', '--head', 'HEAD');
  assert.equal(outputs().any, 'false');
  assert.deepEqual(JSON.parse(outputs().matrix), { include: [] });

  writeFileSync(path.join(tmp, 'out'), '');
  run('node', cli, 'changed', '--base', '0'.repeat(40), '--head', 'HEAD');
  assert.equal(matrixNames().length, manifest.apps.length);
  writeFileSync(path.join(tmp, 'out'), '');
  run('node', cli, 'changed', '--base', 'deadbeef'.repeat(5), '--head', 'HEAD');
  assert.equal(matrixNames().length, manifest.apps.length);

  writeFileSync(path.join(tmp, 'out'), '');
  run('node', cli, 'all', '--keys', '--deploy');
  const entries = JSON.parse(outputs().matrix).include;
  assert.deepEqual(entries.map((e) => e.name), ['portal', 'couch', 'wad', 'shed', 'loft', 'turn', 'stall', 'bleat', 'leaf', 'pffft', 'tencryption', 'sift', 'stable', 'founding', 'jockey', 'handkerchief', 'vibeco']);
  assert.ok(entries.every((e) => /^hp-app-/.test(e.cacheKey)));
});

test('a file moved from one app to another selects both (renames are not hidden)', () => {
  const tmp = mkdtempSync(path.join(tmpdir(), 'hp-ci-rename-'));
  const env = { ...process.env, GITHUB_OUTPUT: path.join(tmp, 'out') };
  const run = (cmd, ...a) => execFileSync(cmd, a, { cwd: tmp, encoding: 'utf8', env });
  const commit = () => {
    run('git', 'add', '-A');
    run('git', '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qm', 'x');
  };
  mkdirSync(path.join(tmp, '.github'));
  writeFileSync(path.join(tmp, '.github/ci-apps.json'), readFileSync(path.join(root, '.github/ci-apps.json')));
  for (const [p, body] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(tmp, p)), { recursive: true });
    writeFileSync(path.join(tmp, p), body);
  }
  writeFileSync(path.join(tmp, 'apps/couch/moved.ts'), 'export const x = 1;\n'.repeat(20));
  run('git', 'init', '-q');
  commit();
  const first = run('git', 'rev-parse', 'HEAD').trim();
  run('git', 'mv', 'apps/couch/moved.ts', 'apps/wad/moved.ts');
  commit();
  run('node', path.join(root, 'scripts/ci/apps.mjs'), 'changed', '--base', first, '--head', 'HEAD');
  const out = Object.fromEntries(readFileSync(path.join(tmp, 'out'), 'utf8').trim().split('\n').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
  assert.deepEqual(JSON.parse(out.matrix).include.map((e) => e.name).sort(), ['couch', 'wad']);
});

test('each app counts the snapshot it really pins today as its input (real repo)', () => {
  const readText = (p) => readFileSync(path.join(root, p), 'utf8');
  const expect = {};
  for (const app of manifest.apps) {
    const pkg = JSON.parse(readText(`${app.path}/package.json`));
    const dep = pkg.dependencies?.['@hp/shared'];
    const pinned = pinnedPaths(app, readText);
    if (dep) {
      assert.match(dep, /^file:\.\.\/\.\.\/packages\/shared\/published\//, app.name);
      assert.deepEqual(pinned, [dep.replace('file:../../', '')], app.name);
    } else {
      assert.deepEqual(pinned, [], app.name);
    }
    for (const p of pinned) assert.ok(existsSync(path.join(root, p)), `${app.name} pins ${p}, which exists`);
    expect[app.name] = pinned;
  }
  // A change inside a pinned snapshot selects exactly the apps that pin it.
  const snapshots = [...new Set(Object.values(expect).flat())];
  for (const snap of snapshots) {
    const wanted = Object.entries(expect).filter(([, p]) => p.includes(snap)).map(([n]) => n).sort();
    const got = affectedApps(manifest, [`${snap}/src/index.ts`], readText).map((a) => a.name).sort();
    assert.deepEqual(got, wanted, snap);
  }
  // Live shared source selects the apps whose tests import it (their extraInputs), whichever snapshot they pin.
  assert.deepEqual(affectedApps(manifest, ['packages/shared/src/index.ts'], readText).map((a) => a.name).sort(), ['couch', 'loft', 'shed']);
});

test('an app can keep files in the Actions cache, keyed on its pin files (Bleat models, #154)', () => {
  const manifest = loadManifest(path.join(root, '.github/ci-apps.json'));
  const bleat = manifest.apps.find((a) => a.name === 'bleat');
  const read = (p) => (p === 'apps/bleat/models.lock.json' ? '{"pack":"a"}' : '');
  const key = filesCacheKey(bleat, read);
  assert.match(key, /^hp-files-bleat-[0-9a-f]{20}$/);
  assert.notEqual(key, filesCacheKey(bleat, () => '{"pack":"b"}'));
  const entry = matrixEntry(manifest, bleat, '', read);
  assert.equal(entry.filesCachePath, 'apps/bleat/models-cache');
  assert.equal(entry.filesCacheKey, key);
  const couch = matrixEntry(manifest, manifest.apps.find((a) => a.name === 'couch'), '', read);
  assert.equal(couch.filesCachePath, '');
  assert.equal(couch.filesCacheKey, '');
});

// ---- Portal tiles come from each app's portal.json and favicon.svg (#341) ----

test('portal tile inputs are each published app portal.json and favicon.svg', () => {
  assert.deepEqual(portalAppInputs(manifest).sort(), ['bleat', 'couch', 'founding', 'handkerchief', 'jockey', 'leaf', 'loft', 'pffft', 'shed', 'sift', 'stable', 'stall', 'tencryption', 'turn', 'vibeco', 'wad']
    .flatMap((n) => [`apps/${n}/portal.json`, `apps/${n}/public/favicon.svg`]).sort());
  const portal = manifest.apps.find((a) => a.name === 'portal');
  const inputs = inputPaths(manifest, portal, read);
  for (const p of portalAppInputs(manifest)) assert.ok(inputs.includes(p), p);
  const couch = manifest.apps.find((a) => a.name === 'couch');
  assert.ok(!inputPaths(manifest, couch, read).some((p) => p.endsWith('/portal.json')));
});

test("changing another app's portal.json or favicon.svg affects the portal and that app", () => {
  for (const f of ['apps/couch/portal.json', 'apps/bleat/public/favicon.svg', 'apps/turn/portal.json', 'apps/wad/public/favicon.svg']) {
    const got = names([f]).sort();
    assert.ok(got.includes('portal'), f);
    assert.deepEqual(got, ['portal', f.split('/')[1]].sort(), f);
  }
});

test('changing an unrelated file inside another app does not affect the portal', () => {
  for (const f of ['apps/couch/src/App.tsx', 'apps/shed/public/icons/icon-192.png', 'apps/loft/public/manifest.webmanifest', 'apps/bleat/src/favicon.ts']) {
    assert.ok(!names([f]).includes('portal'), f);
  }
});

test('adding or removing an app in .github/ci-apps.json affects the portal', () => {
  assert.ok(names(['.github/ci-apps.json']).includes('portal'));
  // A newly listed published app adds its tile files to the portal inputs.
  const grown = { ...manifest, apps: [...manifest.apps, { name: 'newapp', path: 'apps/newapp', site: 'newapp', extraInputs: [] }] };
  assert.ok(portalAppInputs(grown).includes('apps/newapp/portal.json'));
  assert.ok(portalAppInputs(grown).includes('apps/newapp/public/favicon.svg'));
  const shrunk = { ...manifest, apps: manifest.apps.filter((a) => a.name !== 'bleat') };
  assert.ok(!portalAppInputs(shrunk).some((p) => p.startsWith('apps/bleat/')));
  // Unpublished apps (couch-relay) have no tile.
  assert.ok(!portalAppInputs(manifest).some((p) => p.startsWith('apps/couch-relay/')));
});

test("the portal cache key follows another app's portal.json and favicon.svg, not its other files", () => {
  const portal = manifest.apps.find((a) => a.name === 'portal');
  const k = (h) => cacheKey(manifest, portal, read, (p) => h[p] ?? 'g');
  const base = k({});
  assert.notEqual(base, k({ 'apps/couch/portal.json': 'p2' }));
  assert.notEqual(base, k({ 'apps/stall/public/favicon.svg': 'i2' }));
  assert.notEqual(base, k({ '.github/ci-apps.json': 'm2' }));
  // Other files in an app change that app's folder hash, which is not a portal input.
  assert.equal(base, k({ 'apps/couch': 'c2', 'apps/couch/src/App.tsx': 'x2' }));
});

test('every published app except the portal has a portal.json and favicon.svg (real repo)', () => {
  for (const app of manifest.apps.filter((a) => a.site !== null && a.site !== '')) {
    assert.ok(existsSync(path.join(root, app.path, 'portal.json')), `${app.path}/portal.json`);
    assert.ok(existsSync(path.join(root, app.path, 'public/favicon.svg')), `${app.path}/public/favicon.svg`);
    const meta = JSON.parse(readFileSync(path.join(root, app.path, 'portal.json'), 'utf8'));
    assert.equal(meta.id, app.name);
  }
});
