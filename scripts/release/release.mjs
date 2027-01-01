// Release helper for the auditor (#205). Plain Node, no dependencies.
//
//   node scripts/release/release.mjs plan [--head <ref>]
//       Read-only summary of the batch: PRs, changed apps, relay and CSP changes,
//       service worker bumps, changelog entries, and CI state. Exits 1 on a blocker.
//   node scripts/release/release.mjs prepare --summary "<text>" [--bump app=minor] [--date YYYY-MM-DD]
//       On a clean local `next` (refuses if a batch is already prepared): merge origin/main in if it
//       is ahead, bump each changed app's
//       version, fold the changelogs under the new versions and `[batch-...]`, and commit.
//   node scripts/release/release.mjs publish --approval "<Kale's words>" [--dry-run]
//       Push `next`, then fast-forward `main`. Refuses unless the commit is covered by green CI.
//   node scripts/release/release.mjs tag --approval "<Kale's words>" [--dry-run]
//       After the Deploy run succeeds: tag the batch and each app version, push the tags, then
//       run merge-back.
//   node scripts/release/release.mjs tag --auto --sha <commit> [--dry-run]
//       What .github/workflows/tag-release.yml runs after a successful Deploy run. No approval
//       argument (the Deploy run is the approval), no Deploy lookup, no merge-back.
//   node scripts/release/release.mjs merge-back
//       Merge origin/main into `next` and push it, only when main has commits next lacks
//       (for example, earlier daily list commits to main).
//
// Nothing here replaces Kale's approval. `publish` needs his quoted words, and the Deploy run
// still waits for his approval on the GitHub website. `tag` only labels a commit that is already
// live, so the workflow may run it with --auto once that Deploy run succeeds.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';
import { loadManifest } from '../ci/apps.mjs';
import { isUnshipped } from '../cloudflare/changed-apps.mjs';

const GIT_NAME = process.env.HP_GIT_NAME || 'mjolnir3286';
const GIT_EMAIL = process.env.HP_GIT_EMAIL || '200695202+mjolnir3286@users.noreply.github.com';
const TRAILER = 'Co-authored-by: copilot-swe-agent[bot] <198982749+Copilot@users.noreply.github.com>';
const DEPLOY = 'Deploy to Cloudflare Pages';
const CHECKS = 'PR checks';

// ---- Pure helpers (tested) ----

export function bumpVersion(version, kind) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!m) throw new Error(`Not a plain x.y.z version: ${version}`);
  let [major, minor, patch] = m.slice(1).map(Number);
  if (kind === 'major') [major, minor, patch] = [major + 1, 0, 0];
  else if (kind === 'minor') [minor, patch] = [minor + 1, 0];
  else if (kind === 'patch') patch += 1;
  else throw new Error(`Unknown bump "${kind}" (use major, minor or patch)`);
  return `${major}.${minor}.${patch}`;
}

/** Text under `## [Unreleased]` up to the next version heading, or null when there is no such heading. */
export function unreleasedBody(text) {
  const start = text.indexOf('## [Unreleased]\n');
  if (start === -1) return null;
  const rest = text.slice(start + '## [Unreleased]\n'.length);
  const next = rest.search(/^## \[/m);
  return next === -1 ? rest : rest.slice(0, next);
}

/** Moves the Unreleased entries under a new version heading. Null when there is nothing to move. */
export function foldAppChangelog(text, version, date) {
  const body = unreleasedBody(text);
  if (body === null || !body.trim()) return null;
  return text.replace('## [Unreleased]\n', () => `## [Unreleased]\n\n## [${version}] - ${date}\n`);
}

export function foldRootChangelog(text, batch, date, intro) {
  if (unreleasedBody(text) === null) throw new Error('The root CHANGELOG.md has no "## [Unreleased]" heading.');
  return text.replace('## [Unreleased]\n', () => `## [Unreleased]\n\n## [${batch}] - ${date}\n\n${intro}\n`);
}

/** batch-YYYY-MM-DD, then batch-YYYY-MM-DDb, c, ... for the first name that no tag uses. */
export function nextBatchName(date, existingTags) {
  const taken = new Set(existingTags);
  const base = `batch-${date}`;
  if (!taken.has(base)) return base;
  for (const letter of 'bcdefghijklmnopqrstuvwxyz') if (!taken.has(base + letter)) return base + letter;
  throw new Error(`No free batch name left for ${date}`);
}

/** Files main may change without a new CI run: docs, changelogs, version bumps, and the old daily list data. */
const CI_SAFE = [
  /^[^/]+\.md$/,
  /^docs\//,
  /^apps\/[^/]+\/(CHANGELOG|README)\.md$/,
  /^apps\/couch\/public\/data\/upcoming-releases\.json$/,
  /^apps\/loft\/public\/data\/open-library-lists\.json$/,
];
export const isCiSafe = (file) => CI_SAFE.some((re) => re.test(file));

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

const PACKAGE_FILE = /^apps\/[^/]+\/package(-lock)?\.json$/;

/** True when two package.json (or lockfile) texts differ only in the version fields. */
export function isVersionOnlyChange(oldText, newText) {
  if (oldText == null || newText == null) return false;
  const strip = (text) => {
    const json = JSON.parse(text);
    delete json.version;
    if (json.packages?.['']) delete json.packages[''].version;
    return json;
  };
  try {
    return isDeepStrictEqual(strip(oldText), strip(newText));
  } catch {
    return false;
  }
}

/** Batch names (batch-...) that a root changelog has a heading for. */
export const batchHeadings = (text) => [...(text ?? '').matchAll(/^## \[(batch-[^\]]+)\]/gm)].map((m) => m[1]);

/** Hosts that a diff adds to Content-Security-Policy lines (a host that only moved between lines doesn't count). */
export function cspHostsAdded(diffText) {
  const added = new Set();
  const removed = new Set();
  for (const line of diffText.split('\n')) {
    if (!/^[+-](?![+-])/.test(line) || !/-src\b/.test(line)) continue;
    for (const host of line.match(/https?:\/\/[^\s"'`;,)]+/g) ?? []) (line[0] === '+' ? added : removed).add(host);
  }
  return [...added].filter((host) => !removed.has(host));
}

/** package.json or package-lock.json text with a new version, keeping npm's 2-space format. */
export function setPackageVersion(text, version) {
  const json = JSON.parse(text);
  json.version = version;
  if (json.packages?.['']) json.packages[''].version = version;
  return `${JSON.stringify(json, null, 2)}\n`;
}

export function parseArgs(argv) {
  const out = { _: [], bump: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) out._.push(a);
    else if (a === '--bump') {
      const [app, kind] = (argv[++i] ?? '').split('=');
      if (!app || !kind) throw new Error('--bump needs app=patch|minor|major');
      out.bump[app] = kind;
    } else if (['--dry-run', '--auto'].includes(a)) out[a.slice(2)] = true;
    else {
      const value = argv[++i];
      if (value === undefined) throw new Error(`${a} needs a value`);
      out[a.slice(2)] = value;
    }
  }
  return out;
}

// ---- Git and GitHub ----

let rootDir;
function root() {
  rootDir ??= execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  return rootDir;
}
const run = (cmd, args) => execFileSync(cmd, args, { cwd: root(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const git = (...args) => run('git', args);
const gitOk = (...args) => {
  try {
    return git(...args);
  } catch {
    return null;
  }
};
const lines = (text) => (text ? text.split('\n').filter(Boolean) : []);
const show = (ref, file) => gitOk('show', `${ref}:${file}`);
const isAncestor = (ancestor, descendant) => gitOk('merge-base', '--is-ancestor', ancestor, descendant) !== null;
const gitIdentity = ['-c', `user.name=${GIT_NAME}`, '-c', `user.email=${GIT_EMAIL}`];
const readFile = (file) => readFileSync(path.join(root(), file), 'utf8');
const writeFile = (file, text) => writeFileSync(path.join(root(), file), text);

function fetchAll() {
  git('fetch', 'origin', '--tags', 'next:refs/remotes/origin/next', 'main:refs/remotes/origin/main');
}

/** Conclusions of the named workflow's runs for a commit. Null when GitHub can't be reached. */
function runConclusions(sha, name) {
  try {
    const out = run('gh', [
      'api',
      `repos/{owner}/{repo}/actions/runs?head_sha=${sha}&per_page=50`,
      '--jq',
      `[.workflow_runs[] | select(.name == "${name}") | .conclusion // .status] | join(",")`,
    ]);
    return out ? out.split(',') : [];
  } catch {
    return null;
  }
}

/** Files changed on main that are not docs, data or version bumps. */
function unsafeChanges(from, to) {
  return lines(git('diff', '--no-renames', '--name-only', from, to)).filter(
    (f) => !(isCiSafe(f) || (PACKAGE_FILE.test(f) && isVersionOnlyChange(show(from, f), show(to, f)))),
  );
}

function githubPages(endpoint) {
  return JSON.parse(
    execFileSync('gh', ['api', '--paginate', '--slurp', endpoint], {
      cwd: root(),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 64 * 1024 * 1024,
    }),
  );
}

/** Every change on the first-parent chain since main must match a green pull_request run of PR checks. */
function ciCoverage(head) {
  let commits;
  try {
    commits = lines(git('rev-list', '--first-parent', '--reverse', 'origin/main..' + head));
  } catch {
    return { ok: false, why: 'could not read the commits since main' };
  }
  const covered = [];
  try {
    for (const sha of commits) {
      const parents = git('rev-list', '--parents', '-n', '1', sha).split(' ').slice(1);
      const short = sha.slice(0, 7);
      const tree = git('rev-parse', sha + '^{tree}');
      if (parents.length) {
        const changed = lines(git('diff', '--no-renames', '--name-only', parents[0], sha));
        if (!changed.length) continue;
        const subject = git('log', '-1', '--format=%s', sha);
        if (
          parents.length === 1 &&
          subject.startsWith('docs(repo): record the') &&
          changed.every(
            (f) =>
              f === 'CHANGELOG.md' ||
              /^apps\/[^/]+\/CHANGELOG\.md$/.test(f) ||
              (PACKAGE_FILE.test(f) && isVersionOnlyChange(show(parents[0], f), show(sha, f))),
          )
        ) continue;
        // prepare and merge-back merge the already published main into next.
        if (parents.length === 2 && isAncestor(parents[1], 'origin/main')) {
          const merged = gitOk('merge-tree', '--write-tree', parents[0], parents[1]);
          if (merged && lines(merged)[0] === tree) continue;
        }
      }

      const prs = githubPages('repos/{owner}/{repo}/commits/' + sha + '/pulls').flat();
      const found = prs.find((p) => p.merged_at && p.merge_commit_sha === sha && p.base?.ref === 'next');
      const pr = found ? { number: found.number, head: found.head.sha } : null;
      if (!pr) return { ok: false, why: 'commit ' + short + ' is not a merged pull request into next, and it is not a release commit' };

      const runs = githubPages(
        'repos/{owner}/{repo}/actions/workflows/pr-checks.yml/runs?event=pull_request&head_sha=' + pr.head + '&per_page=100',
      ).flatMap((page) => page.workflow_runs);
      let match = null;
      for (const r of runs) {
        if (r.event !== 'pull_request' || r.head_sha !== pr.head || r.conclusion !== 'success') continue;
        const tested = (r.referenced_workflows ?? []).find((w) => w.ref === 'refs/pull/' + pr.number + '/merge')?.sha;
        if (!tested) continue;
        const testedTree = gitOk('rev-parse', '--verify', '--quiet', tested + '^{tree}') ||
          run('gh', ['api', 'repos/{owner}/{repo}/git/commits/' + tested, '--jq', '.tree.sha']);
        if (testedTree === tree) {
          match = r;
          break;
        }
      }
      if (!match) {
        return {
          ok: false,
          why: 'PR #' + pr.number + ' (' + short + ') has no green pull_request "PR checks" run that tested the files that were merged',
        };
      }
      covered.push('#' + pr.number);
    }
  } catch {
    return { ok: false, why: 'could not read CI state from GitHub (is `gh` signed in?)' };
  }
  return { ok: true, covered };
}

// ---- Plan ----

function gather(head) {
  const manifest = loadManifest(path.join(root(), '.github/ci-apps.json'));
  const base = 'origin/main';
  const files = lines(git('diff', '--no-renames', '--name-only', `${base}...${head}`));
  const apps = manifest.apps
    .filter((app) => app.site !== null)
    .map((app) => {
      const changed = files.filter((f) => {
        // Test-only files, README.md and CHANGELOG.md are not shipped, so they are not a release change.
        if (isUnshipped(f)) return false;
        // Only the portal reads apps/<app>/portal.json, to build that app's tile.
        if (/^apps\/(?!portal\/)[^/]+\/portal\.json$/.test(f)) return app.name === 'portal';
        return f.startsWith(`${app.path}/`) && !/\/(CHANGELOG|README)\.md$/.test(f);
      });
      // Dependency updates alone rebuild the app but don't get a version of their own.
      const depsOnly = changed.length > 0 && changed.every((f) => /\/package(-lock)?\.json$/.test(f));
      const shippedRe = new RegExp(`^${app.path}/(src/|public/|index\\.html$|vite\\.config\\.ts$)`);
      const shipped = changed.filter((f) => shippedRe.test(f) && !f.endsWith('/public/sw.js') && !f.includes('/public/data/'));
      const version = (ref) => {
        const text = show(ref, `${app.path}/package.json`);
        return text ? JSON.parse(text).version : null;
      };
      const sw = (ref) => show(ref, `${app.path}/public/sw.js`)?.match(/-shell-v(\d+)/)?.[1] ?? null;
      const body = unreleasedBody(show(head, `${app.path}/CHANGELOG.md`) ?? '') ?? '';
      return {
        name: app.name,
        path: app.path,
        changed,
        shipped,
        depsOnly,
        versionMain: version(base),
        versionHead: version(head),
        swMain: sw(base),
        swHead: sw(head),
        entry: body.trim().length > 0,
        minorHint: /^### Added/m.test(body),
        csp: cspHostsAdded(gitOk('diff', `${base}...${head}`, '--', `${app.path}/vite.config.ts`) ?? ''),
      };
    });
  const mergeBase = gitOk('merge-base', head, base) ?? head;
  return {
    head,
    prs: lines(git('log', '--no-merges', '--format=%s', `${base}..${head}`)),
    apps,
    relay: files.filter((f) => f.startsWith('apps/couch-relay/') && !isUnshipped(f)),
    mainUnsafe: unsafeChanges(mergeBase, base),
    other: files.filter((f) => /^(\.github\/|packages\/shared\/)/.test(f)),
    mainAhead: !isAncestor(base, head),
  };
}

function report(data) {
  const out = [];
  const blockers = [];
  out.push(`Batch since main: ${data.prs.length} commit(s)`);
  for (const s of data.prs) out.push(`  - ${s}`);
  if (data.mainAhead) out.push(`origin/main is ahead of ${data.head} (other commits); prepare merges it in.`);
  if (data.mainUnsafe.length) blockers.push(`main has changes beyond data, docs and versions: ${data.mainUnsafe.slice(0, 8).join(', ')}`);
  out.push('Apps:');
  for (const app of data.apps) {
    if (!app.changed.length) continue;
    const bumped = app.versionHead !== app.versionMain;
    if (app.depsOnly && !bumped) {
      out.push(`  - ${app.name}: dependency updates only, no version bump`);
      continue;
    }
    const tag = bumped ? `already ${app.versionHead}` : `${app.versionMain}, will bump (${app.minorHint ? 'minor' : 'patch'})`;
    out.push(`  - ${app.name}: ${app.changed.length} file(s), ${tag}`);
    if (!bumped && !app.entry) out.push('    ! no changelog entry under [Unreleased]');
    if (app.shipped.length && app.swHead !== null && app.swHead === app.swMain) out.push(`    ! shipped files changed but the service worker cache is still shell-v${app.swHead}`);
    for (const host of app.csp) out.push(`    ! CSP host added: ${host} (Kale must have approved it)`);
  }
  if (!data.apps.some((a) => a.changed.length)) out.push('  (no app changed)');
  if (data.other.length) out.push(`Also changed (not in any app): ${data.other.slice(0, 8).join(', ')}${data.other.length > 8 ? ', ...' : ''}`);
  if (data.relay.length) {
    out.push(`Relay changed: ${data.relay.join(', ')}`);
    out.push('  The relay deploys first in the same Deploy to Cloudflare Pages run.');
  } else out.push('Relay: unchanged');
  return { text: out.join('\n'), blockers };
}

function plan(args) {
  fetchAll();
  const head = args.head ?? 'origin/next';
  const { text, blockers } = report(gather(head));
  const coverage = ciCoverage(head);
  console.log(`Checked ${git('rev-parse', '--short', head)} (${head})`);
  console.log(text);
  console.log(`CI: ${coverage.ok ? (coverage.covered.length ? `green pull_request checks for ${coverage.covered.join(', ')}` : 'no changes since main need CI') : `NOT OK, ${coverage.why}`}`);
  if (!coverage.ok) blockers.push(coverage.why);
  if (blockers.length) {
    console.log('\nBlockers:');
    for (const b of blockers) console.log(`  * ${b}`);
    process.exitCode = 1;
  } else console.log('\nNo blockers.');
}

// ---- Prepare ----

function requireCleanNext() {
  if (git('status', '--porcelain')) throw new Error('The working tree is not clean.');
  if (git('rev-parse', '--abbrev-ref', 'HEAD') !== 'next') throw new Error('Check out the local `next` branch first.');
}

function prepare(args) {
  if (!args.summary) throw new Error('prepare needs --summary "<one or two plain sentences for the batch>"');
  requireCleanNext();
  fetchAll();
  git('merge', '--ff-only', 'origin/next');
  const unpublished = batchHeadings(readFile('CHANGELOG.md')).filter((b) => !batchHeadings(show('origin/main', 'CHANGELOG.md')).includes(b));
  if (unpublished.length || git('log', '-1', '--format=%s').startsWith('docs(repo): record the')) {
    throw new Error(`A batch is already prepared (${unpublished.join(', ') || 'HEAD is a release commit'}). Publish it, or reset local next to origin/next to start over.`);
  }
  const mainRisk = unsafeChanges(gitOk('merge-base', 'HEAD', 'origin/main') ?? 'HEAD', 'origin/main');
  if (mainRisk.length) throw new Error(`Not preparing: main has changes beyond data, docs and versions: ${mainRisk.slice(0, 8).join(', ')}`);
  if (!isAncestor('origin/main', 'HEAD')) {
    try {
      git(...gitIdentity, 'merge', '--no-gpg-sign', 'origin/main', '-m', 'Merge main into next before the batch', '-m', TRAILER);
    } catch (error) {
      gitOk('merge', '--abort');
      throw new Error(`Merging origin/main into next conflicted. Resolve it by hand. ${error.message}`);
    }
  }
  const data = gather('HEAD');
  const { blockers } = report(data);
  if (blockers.length) throw new Error(`Not preparing: ${blockers.join('; ')}`);
  const changed = data.apps.filter((a) => a.changed.length && !(a.depsOnly && a.versionHead === a.versionMain));
  if (!changed.length && !data.relay.length) throw new Error('No app or relay changed, so there is nothing to record.');
  // The date is Kale's (Eastern) day, not UTC's.
  const date = args.date ?? new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

  const versions = [];
  const touched = ['CHANGELOG.md'];
  for (const app of changed) {
    let version = app.versionHead;
    if (app.versionHead === app.versionMain) {
      version = bumpVersion(app.versionMain, args.bump[app.name] ?? (app.minorHint ? 'minor' : 'patch'));
      for (const file of ['package.json', 'package-lock.json']) {
        const p = `${app.path}/${file}`;
        writeFile(p, setPackageVersion(readFile(p), version));
        touched.push(p);
      }
      const folded = foldAppChangelog(readFile(`${app.path}/CHANGELOG.md`), version, date);
      if (folded === null) console.log(`! ${app.name}: no changelog entry to fold, add one by hand`);
      else {
        writeFile(`${app.path}/CHANGELOG.md`, folded);
        touched.push(`${app.path}/CHANGELOG.md`);
      }
    }
    versions.push({ name: app.name, version });
  }
  const label = (versions.length || !data.relay.length ? versions.map((v) => `${v.name[0].toUpperCase()}${v.name.slice(1)} ${v.version}`).join(', ') : 'Relay');
  const batch = nextBatchName(date, lines(git('tag', '-l', `batch-${date}*`)));
  writeFile('CHANGELOG.md', foldRootChangelog(readFile('CHANGELOG.md'), batch, date, `${label}. ${args.summary}`));
  git('add', ...touched);
  git(...gitIdentity, 'commit', '--no-gpg-sign', '-m', `docs(repo): record the ${batch.replace('batch-', '')} batch, ${label}`, '-m', TRAILER);
  console.log(`Prepared ${batch}: ${label}\nCommit ${git('rev-parse', '--short', 'HEAD')} is local. Next: publish --approval "<Kale's words>"`);
}

// ---- Publish and tag ----

function requireApproval(args) {
  if (!args.approval || !args.approval.trim()) throw new Error('--approval "<Kale\'s own words>" is required.');
}

async function publish(args) {
  requireApproval(args);
  requireCleanNext();
  fetchAll();
  for (const ref of ['origin/next', 'origin/main']) {
    if (!isAncestor(ref, 'HEAD')) throw new Error(`${ref} has commits that are not in local next. Run prepare again.`);
  }
  const coverage = ciCoverage('HEAD');
  if (!coverage.ok) throw new Error(`Not publishing: ${coverage.why}`);
  const sha = git('rev-parse', 'HEAD');
  if (args['dry-run']) return console.log(`Dry run: would push ${sha.slice(0, 7)} to next, then main.`);
  git('push', 'origin', `${sha}:refs/heads/next`);
  git('push', 'origin', `${sha}:refs/heads/main`);
  console.log(`Pushed ${sha.slice(0, 7)} to next and main.`);
  for (let i = 0; i < 6; i++) {
    await new Promise((resolve) => setTimeout(resolve, 10000));
    try {
      const url = run('gh', ['run', 'list', '--branch', 'main', '--json', 'url,name,headSha', '--jq', `.[] | select(.headSha == "${sha}" and .name == "${DEPLOY}") | .url`]);
      if (url) return console.log(`Deploy run, waiting for Kale's approval on the website: ${url}`);
    } catch {
      break;
    }
  }
  console.log('No Deploy run found yet. If the batch has app changes, check the Actions tab.');
}

/** The batch heading at the top of the root CHANGELOG as of `sha`, and the commit that added it. */
function batchCommit(sha) {
  const batch = /^## \[(batch-[^\]]+)\]/m.exec(show(sha, 'CHANGELOG.md') ?? '')?.[1];
  if (!batch) throw new Error(`No "## [batch-...]" heading in the root CHANGELOG.md at ${sha.slice(0, 7)}.`);
  const commit = lines(git('log', '--format=%H', `-S## [${batch}]`, sha, '--', 'CHANGELOG.md')).pop();
  if (!commit) throw new Error(`Could not find the commit that added "## [${batch}]".`);
  return { batch, commit };
}

function tag(args) {
  const auto = Boolean(args.auto);
  if (auto) {
    if (!args.sha) throw new Error('--auto needs --sha <the commit whose Deploy run succeeded>.');
  } else {
    requireApproval(args);
    fetchAll();
  }
  const tip = git('rev-parse', auto ? args.sha : 'origin/main');
  // Tag the release commit itself, so another commit landing after it changes nothing.
  const { batch, commit } = batchCommit(tip);
  if (!auto) {
    const deploys = [...new Set([commit, tip])].flatMap((sha) => runConclusions(sha, DEPLOY) ?? []);
    if (!deploys.includes('success')) {
      throw new Error(`No successful "${DEPLOY}" run for ${commit.slice(0, 7)} or ${tip.slice(0, 7)}. Wait for it, or tag by hand if the batch triggers no deploy.`);
    }
  }
  const existing = new Set(lines(git('tag', '-l')));
  const note = auto
    ? `Tagged automatically after the "${DEPLOY}" run for ${tip.slice(0, 7)} succeeded.`
    : `Kale approved in session: "${args.approval.trim()}"`;
  const tags = [];
  if (!existing.has(batch)) tags.push({ name: batch, message: `${batch}. ${note}` });
  const manifest = loadManifest(path.join(root(), '.github/ci-apps.json'));
  for (const app of manifest.apps.filter((a) => a.site !== null)) {
    const version = JSON.parse(show(commit, `${app.path}/package.json`)).version;
    if (!existing.has(`${app.name}-v${version}`)) tags.push({ name: `${app.name}-v${version}`, message: `${app.name} ${version} (${batch}). ${note}` });
  }
  if (!tags.length) console.log('Everything is already tagged.');
  else {
    console.log(`Tags on ${commit.slice(0, 7)}: ${tags.map((t) => t.name).join(', ')}`);
    if (!args['dry-run']) {
      for (const t of tags) git(...gitIdentity, 'tag', '-a', '--no-sign', t.name, commit, '-m', t.message);
      git('push', 'origin', ...tags.map((t) => t.name));
      console.log('Tags pushed.');
    }
  }
  if (!auto) mergeBack(args);
}

function mergeBack(args = {}) {
  fetchAll();
  const behind = Number(git('rev-list', '--count', 'origin/next..origin/main'));
  if (!behind) return console.log('Merge back: main has nothing next lacks, skipped.');
  if (args['dry-run']) return console.log(`Dry run: would merge ${behind} commit(s) from main into next.`);
  requireCleanNext();
  git('merge', '--ff-only', 'origin/next');
  try {
    git(...gitIdentity, 'merge', '--no-gpg-sign', 'origin/main', '-m', 'Merge main into next', '-m', TRAILER);
  } catch (error) {
    gitOk('merge', '--abort');
    throw new Error(`Merging origin/main into next conflicted. Resolve it by hand. ${error.message}`);
  }
  git('push', 'origin', 'HEAD:refs/heads/next');
  console.log(`Merge back: merged ${behind} commit(s) from main into next and pushed.`);
}

async function main(argv) {
  const args = parseArgs(argv);
  const [command] = args._;
  if (command === 'plan') plan(args);
  else if (command === 'prepare') prepare(args);
  else if (command === 'publish') await publish(args);
  else if (command === 'tag') tag(args);
  else if (command === 'merge-back') mergeBack(args);
  else {
    console.error('Usage: release.mjs plan|prepare|publish|tag|merge-back ... (see the top of this file)');
    process.exitCode = 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`release: ${error.message}`);
    process.exitCode = 1;
  });
}
