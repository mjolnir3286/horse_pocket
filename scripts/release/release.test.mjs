import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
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

test('isCiSafe allows docs, versions and old daily list data, and nothing shipped', () => {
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
  const a = parseArgs(['prepare', '--summary', 'Hi.', '--bump', 'shed=minor', '--bump', 'wad=patch']);
  assert.deepEqual(a._, ['prepare']);
  assert.equal(a.summary, 'Hi.');
  assert.deepEqual(a.bump, { shed: 'minor', wad: 'patch' });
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
  // main gets a daily-list style commit
  g(work, 'checkout', 'main');
  put('apps/couch/public/data/upcoming-releases.json', '{"n":1}\n');
  g(work, 'add', '-A');
  g(work, 'commit', '-m', 'chore: update daily list data');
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
  // The scratch main starts one daily list commit ahead of next.
  const first = s.release('merge-back');
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /merged 1 commit/);
  const none = s.release('merge-back');
  assert.equal(none.status, 0, none.stderr);
  assert.match(none.stdout, /skipped/);
  s.onMain(() => s.put('apps/couch/public/data/upcoming-releases.json', '{"n":2}\n'), 'chore: update daily list data');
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
  s.g('commit', '-m', 'chore: update daily list data');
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


test("README and CHANGELOG changes don't bump an app or create a new app tag", () => {
  const { s, change } = tileScratch();
  assert.equal(change(['apps/shed/README.md', 'apps/shed/CHANGELOG.md', 'apps/portal/README.md']), '(no app changed)');
  const prepare = s.release('prepare', '--summary', 'Docs only.', '--date', '2026-01-02');
  assert.notEqual(prepare.status, 0);
  s.put('apps/shed/CHANGELOG.md', '# Changelog\n\n## [Unreleased]\n\n## [0.1.0] - 2026-01-01\n\n- First.\n');
  s.g('add', '-A');
  s.g('tag', 'shed-v0.1.0');
  s.g('tag', 'portal-v0.1.0');

  s.put('apps/portal/src.ts', 'portal change\n');
  s.g('add', '-A');
  s.g('commit', '-m', 'portal change');
  s.g('push', 'origin', 'HEAD:next');
  const r = s.release('prepare', '--summary', 'Portal change.', '--date', '2026-01-02');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(JSON.parse(s.read('apps/shed/package.json')).version, '0.1.0');
  const tags = s.release('tag', '--auto', '--sha', s.g('rev-parse', 'HEAD'), '--dry-run');
  assert.equal(tags.status, 0, tags.stdout + tags.stderr);
  assert.match(tags.stdout, /portal-v0\.1\.1/);
  assert.doesNotMatch(tags.stdout, /shed-v/);
});

// CI fixture: a scratch repo and a local stand-in for the GitHub CLI.
function ciScratch(files = { 'apps/shed/src/a.ts': 'export const a = 3;\n' }) {
  const s = scratch();
  s.g('merge', '--no-edit', 'origin/main');
  s.g('push', 'origin', 'HEAD:main', 'HEAD:next');
  const base = s.g('rev-parse', 'HEAD');
  s.g('checkout', '-b', 'feature');
  for (const [file, text] of Object.entries(files)) s.put(file, text);
  s.g('add', '-A');
  s.g('commit', '-m', 'change');
  const head = s.g('rev-parse', 'HEAD');
  s.g('checkout', 'next');
  s.g('merge', '--no-ff', '--no-edit', 'feature');
  const merged = s.g('rev-parse', 'HEAD');
  s.g('push', 'origin', 'HEAD:next');

  const tree = s.g('rev-parse', merged + '^{tree}');
  const tested = s.g('commit-tree', tree, '-p', base, '-p', head, '-m', 'tested merge');
  const data = {
    prs: { [merged]: [{ number: 7, merged_at: '2026-01-01T00:00:00Z', merge_commit_sha: merged, base: { ref: 'next' }, head: { sha: head } }] },
    runs: { [head]: [{ id: 1, event: 'pull_request', head_sha: head, conclusion: 'success', referenced_workflows: [{ ref: 'refs/pull/7/merge', sha: tested }] }] },
  };
  const dir = path.dirname(s.work);
  const bin = path.join(dir, 'bin');
  mkdirSync(bin);
  const state = path.join(dir, 'github.json');
  writeFileSync(path.join(bin, 'gh'), [
    '#!/usr/bin/env node',
    "const fs = require('fs');",
    "const { spawnSync } = require('child_process');",
    'const data = JSON.parse(fs.readFileSync(process.env.HP_FAKE_GH, "utf8"));',
    'const args = process.argv.slice(2);',
    'if (data.fail) process.exit(1);',
    'const url = new URL(args.find(a => a.startsWith("repos/")), "https://example.com");',
    "const p = url.pathname;",
    'let out;',
    'const parts = p.split("/");',
    'if (parts.includes("commits") && parts.at(-1) === "pulls") out = data.prs[parts.at(-2)] || [];',
    'else if (p.endsWith("/actions/workflows/pr-checks.yml/runs")) out = { workflow_runs: data.runs[url.searchParams.get("head_sha")] || [] };',
    'else if (parts.includes("git") && parts.at(-2) === "commits") out = { tree: { sha: (data.trees || {})[parts.at(-1)] } };',
    'else process.exit(2);',
    'if (args.includes("--slurp")) process.stdout.write(JSON.stringify([out]));',
    'else if (p.endsWith("/actions/runs")) process.stdout.write("");',
    'else if (args.includes("--jq")) process.stdout.write((out.tree && out.tree.sha || "") + String.fromCharCode(10));',
    'else process.exit(3);',
  ].join('\n') + '\n');
  chmodSync(path.join(bin, 'gh'), 0o755);
  const release = (...args) => {
    writeFileSync(state, JSON.stringify(data));
    return spawnSync('node', [path.join(here, 'release.mjs'), ...args], {
      cwd: s.work,
      encoding: 'utf8',
      env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH, HP_FAKE_GH: state },
    });
  };
  return { s, data, head, merged, base, tested, release, plan: () => release('plan', '--head', 'HEAD') };
}

test('CI coverage uses the pull request run and allows a later release commit', () => {
  const f = ciScratch();
  const first = f.plan();
  assert.equal(first.status, 0, first.stdout + first.stderr);
  assert.match(first.stdout, /CI: green pull_request checks for #7/);
  const prepared = f.s.release('prepare', '--summary', 'A change.', '--date', '2026-01-02');
  assert.equal(prepared.status, 0, prepared.stdout + prepared.stderr);
  const publish = f.release('publish', '--approval', 'Publish', '--dry-run');
  assert.equal(publish.status, 0, publish.stdout + publish.stderr);
  assert.match(publish.stdout, /Dry run/);
});

test('CI coverage blocks failed, missing, push-only, and mismatched runs', () => {
  const f = ciScratch();
  const good = structuredClone(f.data.runs[f.head][0]);
  const cases = [
    [],
    [{ ...good, conclusion: 'failure' }],
    [{ ...good, conclusion: null }],
    [{ ...good, event: 'push' }],
    [{ ...good, referenced_workflows: [] }],
    [{ ...good, referenced_workflows: [{ ref: 'refs/pull/8/merge', sha: f.tested }] }],
    [{ ...good, referenced_workflows: [{ ref: 'refs/pull/7/merge', sha: f.base }] }],
  ];
  for (const runs of cases) {
    f.data.runs[f.head] = runs;
    const r = f.plan();
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /CI: NOT OK, PR #7 .* has no green pull_request/);
    const publish = f.release('publish', '--approval', 'Publish', '--dry-run');
    assert.notEqual(publish.status, 0);
    assert.match(publish.stderr, /Not publishing/);
  }
  f.data.runs[f.head] = [good];
  f.data.fail = true;
  assert.match(f.plan().stdout, /CI: NOT OK, could not read CI state from GitHub/);
});

test('CI coverage reads a tested merge commit from GitHub when it is not local', () => {
  const f = ciScratch();
  const missing = 'a'.repeat(40);
  f.data.runs[f.head][0].referenced_workflows[0].sha = missing;
  f.data.trees = { [missing]: f.s.g('rev-parse', f.merged + '^{tree}') };
  const r = f.plan();
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('CI coverage blocks direct commits, including a release-named commit that changes code', () => {
  const f = ciScratch();
  f.s.put('apps/shed/src/a.ts', 'export const a = 4;\n');
  f.s.g('add', '-A');
  f.s.g('commit', '-m', 'docs(repo): record the 2026-01-02 batch, Shed 0.2.0');
  const r = f.plan();
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /is not a merged pull request into next, and it is not a release commit/);
});

test('CI coverage allows merging main into next during prepare', () => {
  const f = ciScratch();
  f.s.g('checkout', 'main');
  f.s.g('merge', '--ff-only', 'origin/main');
  f.s.g('checkout', 'next');
  f.s.onMain(() => f.s.put('docs/note.md', 'note\n'), 'docs: note');
  const prepared = f.s.release('prepare', '--summary', 'A change.', '--date', '2026-01-02');
  assert.equal(prepared.status, 0, prepared.stdout + prepared.stderr);
  const r = f.plan();
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('a relay-only batch can be prepared and published without a relay flag', () => {
  const f = ciScratch({ 'apps/couch-relay/src/worker.js': '// relay\n' });
  const plan = f.plan();
  assert.equal(plan.status, 0, plan.stdout + plan.stderr);
  assert.match(plan.stdout, /Relay changed: apps\/couch-relay\/src\/worker\.js/);
  assert.match(plan.stdout, /The relay deploys first in the same Deploy to Cloudflare Pages run/);
  assert.match(plan.stdout, /No blockers/);
  const prepared = f.s.release('prepare', '--summary', 'Relay change.', '--date', '2026-01-02');
  assert.equal(prepared.status, 0, prepared.stdout + prepared.stderr);
  assert.match(f.s.read('CHANGELOG.md'), /## \[batch-2026-01-02\] - 2026-01-02\n\nRelay\. Relay change\./);
  const publish = f.release('publish', '--approval', 'Publish', '--dry-run');
  assert.equal(publish.status, 0, publish.stdout + publish.stderr);
});

test('relay README, CHANGELOG and test changes do not deploy the relay', () => {
  const f = ciScratch({
    'apps/couch-relay/README.md': 'readme\n',
    'apps/couch-relay/CHANGELOG.md': 'changelog\n',
    'apps/couch-relay/test/worker.test.js': '// test\n',
  });
  const plan = f.plan();
  assert.equal(plan.status, 0, plan.stdout + plan.stderr);
  assert.match(plan.stdout, /Relay: unchanged/);
  assert.notEqual(f.s.release('prepare', '--summary', 'Nothing to deploy.').status, 0);
});
