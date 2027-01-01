import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  bumpVersion,
  cspHostsAdded,
  foldAppChangelog,
  foldRootChangelog,
  batchHeadings,
  isCiSafe,
  isVersionOnlyChange,
  nextBatchName,
  parseArgs,
  setPackageVersion,
} from './release.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');

test('bumpVersion', () => {
  assert.equal(bumpVersion('0.6.2', 'patch'), '0.6.3');
  assert.equal(bumpVersion('0.6.2', 'minor'), '0.7.0');
  assert.equal(bumpVersion('0.6.2', 'major'), '1.0.0');
  assert.throws(() => bumpVersion('1.0.0-rc.1', 'patch'));
  assert.throws(() => bumpVersion('1.0.0', 'huge'));
});

test('foldAppChangelog moves entries under the new version and skips an empty Unreleased', () => {
  const text = '# Changelog\n\n## [Unreleased]\n\n### Added\n\n- A thing.\n\n## [0.1.0] - 2026-01-01\n\n- Old.\n';
  assert.equal(
    foldAppChangelog(text, '0.2.0', '2026-02-02'),
    '# Changelog\n\n## [Unreleased]\n\n## [0.2.0] - 2026-02-02\n\n### Added\n\n- A thing.\n\n## [0.1.0] - 2026-01-01\n\n- Old.\n',
  );
  assert.equal(foldAppChangelog('## [Unreleased]\n\n## [0.1.0] - 2026-01-01\n\n- Old.\n', '0.2.0', '2026-02-02'), null);
  assert.equal(foldAppChangelog('# No heading\n', '0.2.0', '2026-02-02'), null);
});

test('foldRootChangelog adds the batch heading and intro, and needs an Unreleased heading', () => {
  const out = foldRootChangelog('## [Unreleased]\n\n### Added\n\n- X.\n', 'batch-2026-02-02', '2026-02-02', 'Shed 0.2.0. Plain words.');
  assert.equal(out, '## [Unreleased]\n\n## [batch-2026-02-02] - 2026-02-02\n\nShed 0.2.0. Plain words.\n\n### Added\n\n- X.\n');
  assert.throws(() => foldRootChangelog('# nothing', 'batch-x', '2026-02-02', 'x'));
});

test('nextBatchName picks the first free suffix', () => {
  assert.equal(nextBatchName('2026-12-09', []), 'batch-2026-12-09');
  assert.equal(nextBatchName('2026-12-09', ['batch-2026-12-09']), 'batch-2026-12-09b');
  assert.equal(nextBatchName('2026-12-09', ['batch-2026-12-09', 'batch-2026-12-09b']), 'batch-2026-12-09c');
});

test('isCiSafe allows docs, versions and collector data, and nothing shipped', () => {
  for (const f of ['CHANGELOG.md', 'docs/auditor.md', 'apps/shed/CHANGELOG.md', 'apps/couch/public/data/upcoming-releases.json']) {
    assert.ok(isCiSafe(f), f);
  }
  for (const f of ['apps/shed/package.json', 'apps/loft/package-lock.json', 'apps/shed/src/App.tsx', 'apps/shed/HELP.md', 'apps/shed/public/sw.js', '.github/workflows/deploy-cloudflare-pages.yml', 'packages/shared/src/index.ts', 'apps/couch-relay/src/worker.js']) {
    assert.ok(!isCiSafe(f), f);
  }
});

test('isVersionOnlyChange accepts version fields only', () => {
  const pkg = (version, deps = {}) => JSON.stringify({ name: 'x', version, dependencies: deps });
  assert.ok(isVersionOnlyChange(pkg('1.0.0'), pkg('1.1.0')));
  assert.ok(!isVersionOnlyChange(pkg('1.0.0'), pkg('1.1.0', { left: '^1.0.0' })));
  assert.ok(!isVersionOnlyChange(null, pkg('1.0.0')));
  const lock = (version, extra = {}) => JSON.stringify({ name: 'x', version, packages: { '': { name: 'x', version }, ...extra } });
  assert.ok(isVersionOnlyChange(lock('1.0.0'), lock('1.0.1')));
  assert.ok(!isVersionOnlyChange(lock('1.0.0'), lock('1.0.1', { 'node_modules/y': { version: '2.0.0' } })));
  assert.ok(!isVersionOnlyChange('not json', pkg('1.0.0')));
});

test('batchHeadings lists batch headings only', () => {
  assert.deepEqual(batchHeadings('## [Unreleased]\n\n## [batch-2026-01-02b] - x\n## [batch-2026-01-02] - x\n## [1.0.0]\n'), ['batch-2026-01-02b', 'batch-2026-01-02']);
  assert.deepEqual(batchHeadings(null), []);
});

test('cspHostsAdded reports only hosts a diff adds', () => {
  const diff = [
    '--- a/vite.config.ts',
    '+++ b/vite.config.ts',
    `-  "connect-src 'self' https://api.tvmaze.com",`,
    `+  "connect-src 'self' https://relay.horsepocket.com https://api.tvmaze.com",`,
    '+  const unrelated = "https://example.com/not-csp";',
  ].join('\n');
  assert.deepEqual(cspHostsAdded(diff), ['https://relay.horsepocket.com']);
});

test('setPackageVersion keeps npm formatting, and round-trips every real package file', () => {
  const lock = JSON.stringify({ name: 'x', version: '1.0.0', packages: { '': { name: 'x', version: '1.0.0' } } }, null, 2) + '\n';
  assert.equal(JSON.parse(setPackageVersion(lock, '1.1.0')).packages[''].version, '1.1.0');
  for (const app of readdirSync(path.join(repoRoot, 'apps'))) {
    for (const file of ['package.json', 'package-lock.json']) {
      const p = path.join(repoRoot, 'apps', app, file);
      let text;
      try {
        text = readFileSync(p, 'utf8');
      } catch {
        continue;
      }
      assert.equal(setPackageVersion(text, JSON.parse(text).version), text, p);
    }
  }
});

test('parseArgs reads flags, values and repeated --bump', () => {
  const a = parseArgs(['prepare', '--summary', 'Hi.', '--bump', 'shed=minor', '--bump', 'wad=patch', '--relay-ok']);
  assert.deepEqual(a._, ['prepare']);
  assert.equal(a.summary, 'Hi.');
  assert.deepEqual(a.bump, { shed: 'minor', wad: 'patch' });
  assert.equal(a['relay-ok'], true);
  assert.throws(() => parseArgs(['--bump', 'nope']));
});

// ---- A scratch repo with a bare origin, to run the real script against ----

function scratch() {
  const dir = mkdtempSync(path.join(tmpdir(), 'hp-release-'));
  const origin = path.join(dir, 'origin.git');
  const work = path.join(dir, 'work');
  const g = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();
  const put = (file, text) => {
    mkdirSync(path.dirname(path.join(work, file)), { recursive: true });
    writeFileSync(path.join(work, file), text);
  };
  const pkg = (name, version) => JSON.stringify({ name, version }, null, 2) + '\n';
  const lock = (name, version) => JSON.stringify({ name, version, packages: { '': { name, version } } }, null, 2) + '\n';

  execFileSync('git', ['init', '--bare', '-b', 'main', origin], { stdio: 'pipe' });
  execFileSync('git', ['clone', origin, work], { stdio: 'pipe' });
  put('.github/ci-apps.json', JSON.stringify({ node: '22', apps: [{ name: 'portal', path: 'apps/portal', site: '' }, { name: 'shed', path: 'apps/shed', site: 'shed' }] }));
  put('CHANGELOG.md', '# Changelog\n\n## [Unreleased]\n');
  for (const app of ['portal', 'shed']) {
    put(`apps/${app}/package.json`, pkg(app, '0.1.0'));
    put(`apps/${app}/package-lock.json`, lock(app, '0.1.0'));
    put(`apps/${app}/CHANGELOG.md`, '# Changelog\n\n## [Unreleased]\n\n## [0.1.0] - 2026-01-01\n\n- First.\n');
  }
  put('apps/shed/src/a.ts', 'export const a = 1;\n');
  g(work, 'add', '-A');
  g(work, 'commit', '-m', 'init');
  g(work, 'push', 'origin', 'HEAD:main');
  g(work, 'checkout', '-b', 'next');
  g(work, 'push', 'origin', 'next');
  // main gets a daily-collector style commit
  g(work, 'checkout', 'main');
  put('apps/couch/public/data/upcoming-releases.json', '{"n":1}\n');
  g(work, 'add', '-A');
  g(work, 'commit', '-m', 'chore: update daily collector data');
  g(work, 'push', 'origin', 'main');
  // next gets a feature with a changelog entry
  g(work, 'checkout', 'next');
  put('apps/shed/src/a.ts', 'export const a = 2;\n');
  put('apps/shed/CHANGELOG.md', '# Changelog\n\n## [Unreleased]\n\n### Added\n\n- A new thing.\n\n## [0.1.0] - 2026-01-01\n\n- First.\n');
  g(work, 'add', '-A');
  g(work, 'commit', '-m', 'feat(shed): a new thing');
  g(work, 'push', 'origin', 'next');
  const release = (...args) => spawnSync('node', [path.join(here, 'release.mjs'), ...args], { cwd: work, encoding: 'utf8' });
  const onMain = (change, message) => {
    g(work, 'checkout', 'main');
    change();
    g(work, 'add', '-A');
    g(work, 'commit', '-m', message);
    g(work, 'push', 'origin', 'main');
    g(work, 'checkout', 'next');
  };
  return { onMain, work, g: (...a) => g(work, ...a), put, release, read: (f) => readFileSync(path.join(work, f), 'utf8') };
}

test('prepare merges main in, bumps changed apps, folds changelogs, and commits', () => {
  const s = scratch();
  const r = s.release('prepare', '--summary', 'A short summary.', '--date', '2026-01-02');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(s.read('apps/shed/package.json')).version, '0.2.0');
  assert.equal(JSON.parse(s.read('apps/shed/package-lock.json')).packages[''].version, '0.2.0');
  assert.equal(JSON.parse(s.read('apps/portal/package.json')).version, '0.1.0');
  assert.match(s.read('apps/shed/CHANGELOG.md'), /## \[Unreleased\]\n\n## \[0\.2\.0\] - 2026-01-02\n\n### Added/);
  assert.match(s.read('CHANGELOG.md'), /## \[batch-2026-01-02\] - 2026-01-02\n\nShed 0\.2\.0\. A short summary\./);
  assert.equal(s.read('apps/couch/public/data/upcoming-releases.json'), '{"n":1}\n');
  assert.equal(s.g('status', '--porcelain'), '');
  s.g('merge-base', '--is-ancestor', 'origin/main', 'HEAD');
});

test('prepare honours --bump, and refuses a dirty tree or a missing summary', () => {
  const s = scratch();
  assert.notEqual(s.release('prepare', '--date', '2026-01-02').status, 0);
  s.put('stray.txt', 'x');
  const dirty = s.release('prepare', '--summary', 'x');
  assert.notEqual(dirty.status, 0);
  assert.match(dirty.stderr, /not clean/);
  s.g('clean', '-fd');
  assert.equal(s.release('prepare', '--summary', 'x', '--bump', 'shed=major', '--date', '2026-01-02').status, 0);
  assert.equal(JSON.parse(s.read('apps/shed/package.json')).version, '1.0.0');
});

test('publish and tag refuse without Kale\'s words', () => {
  const s = scratch();
  assert.match(s.release('publish').stderr, /--approval/);
  assert.match(s.release('tag').stderr, /--approval/);
});

test('prepare twice is refused: one batch heading and one release commit', () => {
  const s = scratch();
  assert.equal(s.release('prepare', '--summary', 'x', '--date', '2026-01-02').status, 0);
  const head = s.g('rev-parse', 'HEAD');
  const again = s.release('prepare', '--summary', 'x', '--date', '2026-01-02');
  assert.notEqual(again.status, 0);
  assert.match(again.stderr, /already prepared/);
  assert.equal(s.g('rev-parse', 'HEAD'), head);
  assert.equal((s.read('CHANGELOG.md').match(/^## \[batch-/gm) ?? []).length, 1);
  assert.equal(s.g('log', '--format=%s', '--grep=record the').split('\n').length, 1);
});

test('prepare refuses a dependency change on main, and accepts a version-only bump', () => {
  const dep = scratch();
  dep.onMain(() => dep.put('apps/shed/package.json', JSON.stringify({ name: 'shed', version: '0.1.0', dependencies: { left: '^1.0.0' } }, null, 2) + '\n'), 'chore(deps): add left');
  const refused = dep.release('prepare', '--summary', 'x', '--date', '2026-01-02');
  assert.notEqual(refused.status, 0);
  assert.match(refused.stderr, /apps\/shed\/package\.json/);
  assert.equal(dep.g('log', '-1', '--format=%s'), 'feat(shed): a new thing');

  const ver = scratch();
  ver.onMain(() => {
    ver.put('apps/portal/package.json', JSON.stringify({ name: 'portal', version: '0.1.1' }, null, 2) + '\n');
    ver.put('apps/portal/package-lock.json', JSON.stringify({ name: 'portal', version: '0.1.1', packages: { '': { name: 'portal', version: '0.1.1' } } }, null, 2) + '\n');
  }, 'chore(portal): bump');
  assert.equal(ver.release('prepare', '--summary', 'x', '--date', '2026-01-02').status, 0);
});

test('merge-back merges main into next only when main has commits next lacks', () => {
  const s = scratch();
  // The scratch main starts one collector commit ahead of next.
  const first = s.release('merge-back');
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /merged 1 commit/);
  const none = s.release('merge-back');
  assert.equal(none.status, 0, none.stderr);
  assert.match(none.stdout, /skipped/);
  s.onMain(() => s.put('apps/couch/public/data/upcoming-releases.json', '{"n":2}\n'), 'chore: update daily collector data');
  const r = s.release('merge-back');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /merged 1 commit/);
  assert.equal(s.g('rev-list', '--count', 'origin/next..origin/main'), '0');
  assert.equal(s.g('rev-parse', 'HEAD'), s.g('rev-parse', 'origin/next'));
});

test('tag --auto tags the release commit even after later commits, and tags only once', () => {
  const s = scratch();
  assert.notEqual(s.release('tag', '--auto').status, 0);
  assert.equal(s.release('prepare', '--summary', 'x', '--date', '2026-01-02').status, 0);
  const release = s.g('rev-parse', 'HEAD');
  s.put('apps/couch/public/data/upcoming-releases.json', '{"n":3}\n');
  s.g('add', '-A');
  s.g('commit', '-m', 'chore: update daily collector data');
  const later = s.g('rev-parse', 'HEAD');
  const first = s.release('tag', '--auto', '--sha', later);
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /Tags pushed/);
  assert.equal(s.g('rev-parse', 'batch-2026-01-02^{commit}'), release);
  assert.equal(s.g('rev-parse', 'shed-v0.2.0^{commit}'), release);
  assert.match(s.g('ls-remote', '--tags', 'origin', 'batch-2026-01-02'), /batch-2026-01-02/);
  assert.match(s.release('tag', '--auto', '--sha', later).stdout, /already tagged/);
});

// A scratch repo whose main has Shed's service worker, with next continuing from there.
function tileScratch() {
  const s = scratch();
  s.g('merge', '--no-edit', 'origin/main');
  s.put('apps/shed/public/sw.js', 'const SHELL_CACHE = "shed-shell-v1";\n');
  s.put('apps/shed/CHANGELOG.md', '# Changelog\n\n## [Unreleased]\n\n## [0.1.0] - 2026-01-01\n\n- First.\n');
  s.g('add', '-A');
  s.g('commit', '-m', 'add service worker');
  s.g('push', 'origin', 'HEAD:main', 'HEAD:next');
  const change = (files) => {
    for (const f of files) s.put(f, 'changed\n');
    s.g('add', '-A');
    s.g('commit', '-m', 'change files');
    s.g('push', 'origin', 'HEAD:next');
    const r = s.release('plan', '--head', 'HEAD');
    const section = r.stdout.split('Apps:\n')[1];
    assert.ok(section !== undefined, r.stdout + r.stderr);
    return section.split(/\n(?=Also changed|Relay)/)[0].trim();
  };
  return { s, change };
}

test("an app's portal.json change is a portal release change and not a change to the app", () => {
  const { s, change } = tileScratch();
  const reported = change(['apps/shed/portal.json']);
  assert.equal(reported, '- portal: 1 file(s), 0.1.0, will bump (patch)\n    ! no changelog entry under [Unreleased]');
  const r = s.release('prepare', '--summary', 'Portal tile update.', '--date', '2026-01-02');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(JSON.parse(s.read('apps/portal/package.json')).version, '0.1.1');
  assert.equal(JSON.parse(s.read('apps/shed/package.json')).version, '0.1.0');
});

test("an app's favicon.svg, or portal.json together with shipped files, still changes the app", () => {
  const warnings = '\n    ! no changelog entry under [Unreleased]\n    ! shipped files changed but the service worker cache is still shell-v1';
  const favicon = tileScratch().change(['apps/shed/public/favicon.svg']);
  assert.equal(favicon, '- shed: 1 file(s), 0.1.0, will bump (patch)' + warnings);
  const both = tileScratch().change(['apps/shed/portal.json', 'apps/shed/src/a.ts']);
  assert.equal(
    both,
    '- portal: 1 file(s), 0.1.0, will bump (patch)\n    ! no changelog entry under [Unreleased]\n  - shed: 1 file(s), 0.1.0, will bump (patch)' + warnings,
  );
});

test('test-only files are not a release change', () => {
  const onlyTests = tileScratch().change([
    'apps/shed/src/lib/app.test.ts',
    'apps/shed/test-browser/entry.ts',
    'apps/portal/test/customize.test.ts',
  ]);
  assert.equal(onlyTests, '(no app changed)');
  const withSource = tileScratch().change(['apps/shed/src/lib/app.test.ts', 'apps/shed/src/a.ts']);
  assert.equal(
    withSource,
    '- shed: 1 file(s), 0.1.0, will bump (patch)\n    ! no changelog entry under [Unreleased]\n    ! shipped files changed but the service worker cache is still shell-v1',
  );
});
