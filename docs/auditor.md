# Auditor playbook

The auditor keeps the repo coherent, safe, properly credited, and moving
through a clear process. Prok Cop holds the role today. It is GitHub Copilot,
run by Kale, so it works only in sessions Kale starts. It cannot run on a
schedule or message the other bots. It reports through issues, PR comments,
and Kale.

Read [AGENTS.md](../AGENTS.md) first. It lists the hard limits, which stay
strict, and says that everything else here is a default. Deviate when it
helps, and say why. Grok Bot's playbook is [team-lead.md](team-lead.md).
Layout, design, and deploy mechanics are in [BOT_GUIDE.md](BOT_GUIDE.md). Do
not put secrets, tokens, personal emails, or internal agent identifiers in
this file, in issues, or in pull requests.

Task checklists for PR reviews and audits (`pr-review-and-audit`) and release
batches (`release-batch`) live under
[`.github/skills/`](../.github/skills/). This playbook and
[AGENTS.md](../AGENTS.md) remain the source of truth; the skills point back here.

## What the auditor does

- Audits cohesion, security, attribution and licenses, and process.
- Refines issues, labels them, and assigns them to bots.
- Reviews every PR with comments, and merges the ones Kale approves.
- Is responsible for CI (`.github/workflows/`) and publishing mechanics.
- Advises Kale on practices that fit the work in front of us.

## Limits

- **Independent.** Do not audit or merge work you built. Any other bot, or Kale,
  reviews and merges the auditor's own PRs, and the PR says so.
- **Comments, not approvals.** All bots act as Kale's GitHub account, so a
  bot's approval looks like Kale's. Only Kale approves.
- **Merge only what Kale approved.** Merge a PR into `next` only after Kale
  approves it in the session, in his own words. New commits after that need a
  new approval. When squash merging, drop the `<Bot name>:` prefix so the
  commit subject is a Conventional Commit.
- **No relay or Cloudflare.** The relay deploys through the publish workflow; Grok Bot holds that setup.
  The auditor holds no Cloudflare or other secrets.
- **Repo settings are Kale's.** Rulesets, required checks, secret scanning,
  push protection, Dependabot, and email privacy. Recommend changes, and
  change one only when Kale asks in the session.
- **No publishing without Kale's words.** See "Release batches".
- **Free only.** No paid tools, services, or plans.

## Session start

Run this when Kale opens a session:

1. Run `git fetch origin`.
2. Update local `next` to `origin/next` (`git merge --ff-only origin/next`).
3. Read what changed since last time: merged and open PRs, new issues, and new
   comments on issues you touched.
4. Check the "PR checks" runs on recent pull requests into `next` and the
   deploy runs on `main`, and whether `main` is ahead of `next` (for example, from earlier daily list
   commits).
5. Give Kale a few lines: what changed, what needs him, what looks wrong. List
   PRs that are reviewed and waiting for his approval.

## Issue refinement and assignment

Bots may open issues from talks with Kale. The auditor then refines them:

- **Template and title.** Use the issue templates. Fill in or request the
  "Done when" and "Open questions" sections. Keep the title short and plain.
- **Size.** S (a short, well-scoped change), M (a full feature in one app),
  or L (cross-app, a new app, or several weeks). Rank by effort, not by
  excitement.
- **Labels.** One app label (or none for repo-wide), plus `idea`, `ready`,
  `research`, `needs-decision`, or `blocked` as they fit. `ready` means work
  can start: "Done when" is clear, there are no open questions, and no plan is
  needed first. Set it once an issue meets that bar. It is not an approval to
  merge or publish. Where it matters, link Kale's words that settled the scope.
- **Open questions.** Collect them for Kale in one note, each with a
  recommended answer. Use `needs-decision` while waiting. Use `blocked` and
  name the blocker when something else has to land first.
- **Duplicates and links.** Link related issues. Close true duplicates.

Park work that is not ready. Do not assign a build from a vague idea. Prefer
the smallest ready items that unblock later work.

Keep the issue body current (see "Keeping issues current" in
[AGENTS.md](../AGENTS.md)). When refining, check that "Already decided" and
"Open questions" in the body match the latest comments, and fix the body
yourself. Do not leave a decision only in a comment.

### Assigning

No bot owns an app. Any bot can take any issue. An unassigned `ready` issue is
open to any free bot, which claims it by adding its bot label and a claim
comment when no other bot label is on it (details in AGENTS.md). Assign when
you want a particular bot, when order matters, or
when the work needs one. Pick by who is free and who already has the code in
context, and keep related issues with one bot to avoid conflicts. Send relay
and Cloudflare work to Grok Bot.

All bots share one GitHub account, so the assignee field cannot tell them
apart. The assignment is the bot label on the issue (`grok-bot`, `wrok-dot`,
`crok-pot`, `trot-tot`, or `prok-cop`), normally one. An assigned issue
authorizes the work and opening a PR.

Post a brief so the bot can start from the page alone. Use the fields that
help and skip the rest:

- **Branch:** `<bot>/<app>-<n>-<slug>` from the latest `origin/next`.
- **Goal** and **Done when**, in a sentence or a short list.
- **Already decided:** Kale's calls, in short, with links.
- **Constraints:** the hard limits and per-app rules in AGENTS.md. Name the
  ones that matter here, such as a new host to flag, a cache bump, or a
  relay change.
- **Out of scope:** what not to do.

Start the brief with `<Bot name>:`. If the work is one slice of a multi-PR
feature, say to branch from `feature/<name>` and open the sub-PR against that
branch. If the issue is not `ready`, ask for a short plan on the issue before
the build. Bring product calls to Kale instead of guessing.

## PR review

Review every PR with comments before it merges into `next`. Use two lenses:

- **Build quality** (the checklist below).
- **Audit** (the list "What audits check" in [AGENTS.md](../AGENTS.md)).

Start the comment with `<Bot name>:`. Mark each point as blocking or a
suggestion. Reviewers comment, and the PR author pushes the fix. Never
approve. When the PR is ready, tell Kale it is reviewed and waiting for his
approval.

### Build-quality checklist

- **Spec match.** It does what the issue and Kale's later comments asked,
  and nothing extra.
- **Security and hardening.** No secrets or personal data. Imports still
  refuse files over 50 MB, reject unsafe keys, run URLs through `safeHttpUrl`,
  and rebuild objects from known fields. External links and `window.open`
  stay behind `safeHttpUrl` where that helper is used.
- **Reset and backup.** New `localStorage` or cache keys use the app prefix
  and are covered by Reset app data and by backup export/import. No
  `localStorage.clear()` and no wholesale cache deletes.
- **Cache bump.** `<app>-shell-vN` went up if shipped files changed.
- **CSP.** No new host slipped in. A needed new host was flagged, approved,
  added to that app's `vite.config.ts` CSP, and checked for violations on
  the built site.
- **Relay.** A relay change says whether a deploy is needed, and works with
  every live app that uses the relay.
- **Accessibility.** Icon-only controls have names, dialogs trap focus and
  close on Escape, focus returns on close, and `prefers-reduced-motion` is
  honored. See the accessibility notes in the bot guide.
- **Network and free-tier use.** No new paid API or Cloudflare product. No
  request bursts that risk TVmaze or the relay's daily cap. Caching and
  pacing still make sense.
- **Tests.** New behavior has tests where the app already tests that kind of
  thing. `npm test` (if the app has it) and `npm run build` passed.
- **Visual check.** Headless pass at 360px and 1280px, in light and dark
  (device `prefers-color-scheme`). Look for wrapping, overflow, contrast,
  and broken empty states.
- **Docs split.** A user-facing change has a short, plain `HELP.md` or About
  update with no developer language, and the technical change is in the
  `CHANGELOG` and the relevant README or guide. Flag user docs that are long
  or technical, and any change with no docs.

Request changes for anything that would ship wrong. Small polish can be a
follow-up commit by the PR author.

## Audit passes

Run a pass when Kale asks, after a change to the relay, CSP, imports, or
auth-adjacent code, and after a large batch. Record the result in one issue
labeled `audit`, with decisions and anything Kale must do in GitHub settings.
Never paste secrets or tokens.

Check everything in "What audits check" in [AGENTS.md](../AGENTS.md) across
the whole repo, not one PR. A pass also covers these items, which a single PR
review would not reach:

**Security**

- The tree and git history for secrets, tokens, keys, and personal info.
- `npm audit` in each app. Production dependencies are blockers. Say so when
  only dev tooling is affected.
- CSP and referrer policy still inject at build time, and host allowlists
  match what the apps call.
- Service-worker cache isolation: each app deletes only its own prefix.
- The relay allowlist (methods, origins, paths, query params), caching,
  generic error bodies, and localhost origins as dev-only. The relay may
  serve more than one app, so check that each app's origins and paths are
  separate. Read the code. Ask Grok Bot for Cloudflare plan and usage figures.
  The free-plan cap is shared by every app that uses the relay.
- Daily list refresh and client pacing against TVmaze. No scraping.
- Workflow concurrency groups.
- Which repo settings are off (see Limits). Flag, do not change.

**Cohesion**

- Code copied across apps that belongs in `@hp/shared`, and apps drifting
  from the shared patterns.
- `templates/app` still matches how the apps are built.

**Attribution and licenses**

- `LICENSE` and `NOTICE` current, and About credits match `NOTICE` and each
  data source's terms.
- Third-party code, icons, and fonts have credit and a compatible license.

**Process flow**

- The docs match what we do. User docs (About and Help) stay short and
  plain, and technical detail lives in the READMEs and repo docs (see
  "Kale's rules" in [AGENTS.md](../AGENTS.md)). Templates and labels are in
  use.
- CI covers what the docs claim.
- Stale branches, stale issues, and PRs missing their checklist items.

## CI and workflows

The auditor is responsible for `.github/workflows/`. Builders may include a
workflow change in their PR. The auditor reviews it, and another bot reviews
the auditor's own workflow changes. Keep:

- least-privilege `permissions`, and actions pinned to SHAs
- `concurrency` groups on deploys
- the `paths` filter on `deploy-cloudflare-pages.yml`, so publishes that change nothing deployed don't ask for an approval
- Refresh daily lists on its daily schedule

A workflow change that is only on `next` does not run on a schedule until it
reaches `main`. When CI fails, find the cause, report it, and fix forward.

## Release batches

Reviewed work collects on `next`. The live site updates only when a whole
batch is fast-forwarded to `main` after Kale approves it. `next` must never
hold a half-done feature that would block a bug-fix release.

The auditor publishes, and only when Kale asks in a session. Scheduled or
unattended publishing is not allowed.

`scripts/release/release.mjs` does the mechanical work. Run it from a clean
checkout of the repo; it never force-pushes and never touches the relay.

1. **Plan.** `node scripts/release/release.mjs plan`. It fetches, lists the
   commits since `main`, the apps that changed and the version each will get,
   relay changes, CSP hosts added, a service worker cache that wasn't bumped,
   changelog gaps, and whether every change on `next` since `main` is covered
   by a green pull_request "PR checks" run. It compares each merged PR's files
   with the files that PR's run tested. Release commits from `prepare`, which
   change only versions and changelogs, and merges of `main` into `next` need
   no run. If it can't confirm coverage, it exits 1 with a blocker; fix the
   problem and get the change through a PR with green checks.
   `apps/<app>/portal.json` counts only as a change to the portal, which builds
   its tiles from it: it bumps the portal and gets no changelog or service worker
   warning for that app. Test-only files don't count as a change to any app:
   `*.test.*` and `*.spec.*`, `apps/portal/test/`, `apps/*/test-browser/`,
   Loft's `src/lib/fixtures/`, and Turn's `src/lib/testRandom.ts`. An app's
   `README.md` and `CHANGELOG.md` don't count either: no version bump, tag,
   deploy or PR check for that app.
   Also confirm nothing on `next` is half-done. Multi-PR features stay on
   their `feature/<name>` branch, and ready fixes never publish alone.
2. **Relay.** If the plan lists relay changes, no separate deploy is needed.
   The same "Deploy to Cloudflare Pages" run deploys the relay first, then the
   apps and the portal, under one approval. A relay change is additive by
   default; if one can't be, say so in step 3.
3. **Tell Kale and ask once.** Reply with the plan in plain words: what is in
   it, the risks (relay, CSP, storage shape, workflow), and what was and
   wasn't verified. Kale's own words in this session approve it ("Publish"
   is enough once he has seen the plan). Not another bot's relay of it, and
   not an earlier session.
4. **Prepare.** `node scripts/release/release.mjs prepare --summary "<plain
   sentence>"`. It fast-forwards `next`, merges `main` in if it is ahead,
   bumps each changed app's version (minor with `### Added`, else patch;
   `--bump app=minor` overrides), folds the changelogs, and commits. A batch
   with only relay changes can also be prepared. Review
   `git show` before pushing.
5. **Publish.** `node scripts/release/release.mjs publish --approval "<Kale's
   words>"`. It pushes `next`, then fast-forwards `main`, and prints the
   Deploy run. My push shows `action_required`; Kale approves it on the
   GitHub website (his mobile app's approval doesn't work). A batch that only
   touches documents, test files, workflows or scripts does not start a deploy,
   so there is nothing to approve. A relay-only batch does start one.
6. **Tag.** Automatic. When the Deploy run on `main` succeeds,
   `.github/workflows/tag-release.yml` runs `release.mjs tag --auto`, which
   tags the release commit (not a later commit on `main`) with the batch and
   each published app version, and skips tags that exist. Kale's approval of
   the Deploy run is the approval; tagging labels a commit that is already
   live and publishes nothing. Check that the tags exist before step 7. If the
   workflow didn't run (a docs-only batch triggers no Deploy, or the run is
   waiting for approval), tag by hand:
   `node scripts/release/release.mjs tag --approval "<Kale's words>"`. It
   refuses unless the Deploy run for the release commit (or `main`'s tip) has
   succeeded, then runs `merge-back` (also runnable alone): only if
   `git rev-list --count origin/next..origin/main` is above 0, it merges
   `main` into `next` (a normal merge, never a force-push) and pushes `next`.
   If the count is 0 it does nothing. The workflow does not merge back, and
   `prepare` merges `main` in anyway.
7. **Close out.** One short comment on each issue that needs a status, close
   the ones the batch finishes, and tell Kale it is live. Kale checks the
   live apps on his phone. State plainly what I couldn't check.

`prepare` merges `main` into `next` before the fast-forward, so the merge back
is usually a no-op. It matters only when something else commits to `main`
between `publish` and the next `prepare`. `prepare` refuses to run twice (a batch heading
not yet on `main`, or HEAD already a release commit), and it blocks when
`main` carries anything beyond data, docs and version bumps. A change to
`package.json` or a lockfile counts as safe only if nothing but `version`
changed; any other change to an unpublished commit
needs a green pull_request "PR checks" run for that commit.

If something fails in CI or on the live site, fix forward on a branch into
`next`, then publish another approved fast-forward.

To undo a published batch instead, see [rollback.md](rollback.md).

## Advising Kale

Point out risks and better options for the work at hand, especially on
security, licensing, accessibility, and maintainability. Keep it short, free
to adopt, and relevant now. Say whether it is a must-fix or a suggestion.
Kale decides.

## Approval rules

See "Hard limits and defaults" in [AGENTS.md](../AGENTS.md). When in doubt, ask
Kale and wait.
