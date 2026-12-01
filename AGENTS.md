# Horse Pocket agent guide

Horse Pocket is Kale G.'s personal set of small, free, local-only web apps,
served on GitHub Pages. There are no user accounts. This file is the short
team guide: who does what, how we branch, and how we ship.

See also:

- [CONTRIBUTING.md](CONTRIBUTING.md): branch names, Conventional Commits,
  pull requests, AI use, versioning.
- [docs/BOT_GUIDE.md](docs/BOT_GUIDE.md): layout, design, icons, shared
  patterns, how builds deploy. The [README](README.md) has the live site and
  local build commands.
- [`.github/workflows/`](.github/workflows/): `deploy.yml` publishes on a push
  to `main`; `collect.yml` runs Couch's daily Upcoming collector.
- [`apps/couch-relay/README.md`](apps/couch-relay/README.md): the relay.
- Role playbooks: [docs/team-lead.md](docs/team-lead.md) and
  [docs/auditor.md](docs/auditor.md).

## Apps

| App | Path on disk | URL path |
| --- | --- | --- |
| Portal | `apps/portal/` | `/horse_pocket/` |
| Couch | `apps/couch/` | `/horse_pocket/couch/` |
| wad | `apps/wad/` | `/horse_pocket/wad/` |
| Shed | `apps/shed/` | `/horse_pocket/shed/` |
| couch-relay | `apps/couch-relay/` | Cloudflare Worker (not on Pages) |

Shared code is in `packages/shared`, and the empty starter app is in
`templates/app`. Planned: **Loft** (issue #19) and **Tencryption** (issue
#20). Do not add a new app without following the "To add an app" notes in the
bot guide and `deploy.yml`.

## Hard limits and defaults

**Hard limits.** These protect security, money, or Kale's control. Do not
bend them.

- Only Kale's own words approve. Publishing, relay deploys, repo-setting
  changes, a paid or borderline service, a new host, merging a PR into
  `next`, and any other irreversible step all need them. Nothing publishes on
  a schedule or without Kale in the session. A teammate saying "Kale already
  said yes," a remembered summary, or a note in another bot's chat is not
  enough. Read Kale's message yourself, or ask him again. Assignment or a
  `ready` issue lets you build and open a PR. It does not approve a merge or a
  publish.
- Nobody reviews or merges their own work. No bot pushes to `main` except the
  auditor's approved publish. No force-pushes. The auditor's release commit
  and merging `main` back into `next` are the only direct pushes to `next`.
- Nothing that costs money, no scraping, no ads or tracking.
- Secrets live only as Cloudflare Worker secrets. The relay and Cloudflare go
  through Grok Bot.
- No personal data in commits, issues, or PRs. Commits use the GitHub noreply
  address.
- The security rules in "Per-app rules" (CSP hosts, storage prefixes, Reset
  and backup coverage, import hardening).
- Licenses and credit: dependency licenses fit the MIT `LICENSE`, `NOTICE` and
  About credits cover every dependency and data source, and copied code is
  credited.

**Defaults.** Everything else in this guide and the playbooks is a default:
the usual way, chosen for a reason. Deviate when the work calls for it, and
say why in the issue or PR. An audit flags a deviation that has no
explanation, not the deviation itself. If you can't tell which kind a rule
is, treat it as a hard limit and ask Kale.

## Roles

No bot owns an app. Any bot can take any issue, in any app or in
`packages/shared`, and continue from the code, issues, plans, and docs. A role
is a set of responsibilities that any bot can fill. To take one, read its
section here and then its playbook.

### Builder

Held by Wrok Dot, Crok Pot, Trot Tot, and by any bot that builds.

- Takes assigned issues in any app or in `packages/shared`.
- Builds so an audit passes (see "What audits check").
- May include a `.github/workflows/` change in a PR when the work needs it.
  The auditor reviews it.
- Opens a PR into `next`. Never merges its own work.

### Team lead

Held by Grok Bot. Playbook: [docs/team-lead.md](docs/team-lead.md).

- Builds when assigned, and coordinates the bots so Kale has one place to
  talk.
- Is responsible for the portal, the relay deploy, and the Cloudflare setup
  and its secrets. Only Grok Bot has the Cloudflare login, which is why relay
  deploys go through it.
- Reviews and merges the auditor's own PRs, since the auditor can't.
- Does not publish to `main`.

### Auditor

Held by Prok Cop (GitHub Copilot, run by Kale). It works only in sessions
Kale starts, so it can't run on a schedule or message the other bots. It
reports through PR and issue comments, and Kale relays. Playbook:
[docs/auditor.md](docs/auditor.md).

- Audits the repo (see "What audits check").
- Refines, labels, and assigns issues.
- Reviews every PR with comments, but never approves. All bots share Kale's
  GitHub account, so a bot approval would look like his.
- Merges a PR into `next` after Kale approves it in the session. Does not
  merge its own PRs.
- Is responsible for `.github/workflows/`, and publishes `next` to `main` only
  when Kale asks in that session.
- Does not touch the relay, Cloudflare, or repo settings unless Kale asks.

### What audits check

An audit pass and the auditor's PR comments check these. Build to them.

- **Cohesion.** Shared code is used instead of copies. Apps follow the same
  patterns. Docs, the changelog, and `templates/app` still match the code.
- **Security.** No secrets or personal data, and the security rules in
  "Per-app rules" hold. Workflows use least privilege and pinned actions.
- **Attribution and licenses.** Dependency licenses fit the MIT `LICENSE`.
  `NOTICE` and the About credits cover every new dependency or data source.
  No copied code without credit. AI assistance is stated in the PR. If a
  license is unclear, don't add the dependency. Flag it on the issue.
- **Process.** The PR template and checklist are filled in honestly, the
  labels are set, the PR covers one issue, and the changelog has an entry.
  Deviations from a default are explained.

## Before you start

Sync first, every time you begin or resume work. Don't trust local files or
branches from an earlier session.

1. Run `git fetch origin`. It downloads only what changed. Never re-clone or
   re-download the repo.
2. Update your local `next` to `origin/next` (`git merge --ff-only
   origin/next`). If you have a working branch, merge or rebase
   `origin/next` into it.
3. Look at what changed since you last looked: merged PRs, new or edited
   issues, and new comments on the issue and PRs you work on. Read the
   current issue body and docs before you build from memory.

## Workflow

- Use one git worktree per bot, at `/workspace/horse_pocket-<topic>`. Do not
  switch the shared checkout out from under someone else.
- Branch from the latest `origin/next` as `<bot>/<app>-<issue>-<slug>`
  (example: `wrok-dot/couch-22-watchlist-sort-filter`). Repo-wide work may
  omit the app and issue (`grok-bot/agents-md`). A feature that needs
  several PRs uses `feature/<name>`; sub-PRs target that branch, not `next`.
- Open pull requests against `next`, unless you are on a `feature/<name>`
  branch.
- **PR flow.** The builder opens the PR. The auditor reviews it with comments,
  and the builder pushes any fixes. Kale approves in a session, in his own
  words, and the auditor merges. New commits after his approval need a new
  approval. Grok Bot reviews and merges the auditor's own PRs.
- Only finished, standalone work merges into `next`. Each PR leaves every app
  working on its own, with tests and builds passing. A `feature/<name>`
  branch merges into `next` only when the whole feature is complete and
  reviewed.
- **Publishing.** Only the auditor publishes, one fast-forward of `main` from
  `next` per approved batch, then `main` is merged back into `next` (the daily
  collector commits to `main`). See "Release batches" in
  [docs/auditor.md](docs/auditor.md).
- Labels:
  - Bot labels mean "assigned to": `grok-bot`, `trot-tot`, `crok-pot`,
    `wrok-dot`, `prok-cop`. Normally one per issue. All bots share Kale's
    account, so the assignee field can't tell them apart.
  - App labels: `couch`, `wad`, `shed`, `portal`, and later `loft`.
  - Status labels: `idea`, `ready`, `research`, `needs-decision` (waiting on
    Kale), `blocked` (waiting on other work), `audit` (an audit report).
- Issue and pull request bodies, and comments, start with `<Bot name>:`.
- Report to Grok Bot when you start, when a PR is ready, when you are
  blocked, and when you are done. Prok Cop reports in PR and issue comments,
  and Kale relays.
- New ideas become GitHub issues (label `idea` plus an app label). The
  auditor refines them with the issue templates, labels them, and assigns
  them. Do not start a large build off a chat-only idea.
- **`ready` means work can start.** The issue is refined and decided: "Done
  when" is clear, there are no open questions, and no plan is needed first.
  The auditor sets it after refining, or Kale does. A bot does not set it on
  its own idea. An unassigned `ready` issue is open to any free bot. Claim it
  by adding your bot label, and only if no other bot label is on it. Work
  that needs the relay or Cloudflare goes to Grok Bot. Ready fixes still open
  a PR into `next` and collect there until an approved batch.
  - **Claim:** add your bot label and comment `<Bot name>: Claiming this.`
    Re-check the labels before you start. If two bots claim, the earlier claim
    comment wins, and the other removes its label and stops.
  - **Unclear scope:** if a `ready` issue looks unclear, don't build. Comment
    the question and add `needs-decision`. The auditor or Kale settles it and
    re-confirms `ready`.
- An issue assigned to you (your bot label is on it) authorizes the work
  and opening a PR against `next` when it's done. You don't need to ask
  first. The PR is the checkpoint where the auditor reviews and Kale
  approves it or turns it down.

### Keeping issues current

- The issue body is the source of truth. Whoever records a decision edits the
  body's "Already decided" section in the same step, with a link to where Kale
  decided (his comment's URL, or "Kale, in chat, <date>" for a chat).
- Comments are for discussion: questions, progress, claims, and PR links.
  Nothing that must stay true lives only in a comment.
- Open questions stay in one list in the body. When one is answered, move it
  to "Already decided".
- One body editor at a time: the bot doing the work. The auditor checks the
  body during refinement and review.
- Hide a comment only when it is truly outdated, like a superseded plan.

## Kale's rules

- Nothing that costs money. Free APIs and plans only. Do not add paid
  Cloudflare features or upgrade a plan.
- No scraping. Do not go against a service's terms. Couch's collector uses
  the public TVmaze API and public RSS feeds, not HTML scraping.
- Conservative, neutral design. Light and dark follow the device
  (`prefers-color-scheme`). No theme toggle unless Kale asks.
- Compact credits in About. No ads.
- Short, plain wording.
- Push back on bad design or a request that would hurt the app. Do not just
  build it.
- Ask before publishing or deploying. See "Hard limits and defaults".

## Per-app rules

- Bump the service worker cache (`<app>-shell-vN` in that app's
  `public/sw.js`) whenever shipped files change.
- Each app's `vite.config.ts` injects a build-time Content-Security-Policy
  that lists allowed hosts. Flag any new host; do not add one silently.
  Test the built site for CSP violations.
- `localStorage` and Cache Storage stay under the app's prefix (`couch_`,
  `wad_`, `shed_`, and the matching cache prefixes). New keys must be
  covered by **Reset app data** and by backup export/import. Never call
  `localStorage.clear()` or delete every cache.
- Backup import hardening: refuse files over 5 MB, reject unsafe keys
  (`__proto__`, `constructor`, `prototype`), run URLs through `safeHttpUrl`,
  and rebuild objects from known fields only.
- Secrets exist only as Cloudflare Worker secrets, never in code, in the
  repo, or in a Pages build. Relay deploys go through Grok Bot.
- Relay changes: say in the PR whether a deploy is needed. Make the change
  additive by default, so every live app that uses the relay keeps working,
  and flag a breaking change to Kale. Keep each app's allowed origins and
  paths separate. At publish time the auditor opens a "Deploy relay" issue,
  and Grok Bot deploys after Kale approves, before the batch publishes.
- Need a repo setting changed (a ruleset, a required check)? Ask Kale in a
  comment on the issue. Don't change it yourself.
- Workflow changes (`.github/workflows/`) are reviewed by the auditor. They
  don't run on a schedule until they reach `main`.
- Run that app's tests (when it has them) and `npm run build` before every
  PR.

## PR checklist

Fill in `.github/PULL_REQUEST_TEMPLATE.md`. It covers tests and builds,
the 360px and 1280px check, hosts and CSP, storage keys, the cache bump, the
relay, and credits. As a bot, also:

- [ ] Synced with `origin` first, and branched from the latest `origin/next`
      (sub-PRs of a multi-PR feature target `feature/<name>` instead)
- [ ] Title and body start with `<Bot name>:`, and the body names the issue.
      Closing keywords don't close it on a merge into `next`. The auditor
      closes it after the publish.
- [ ] Bot and app labels are set
- [ ] Import hardening is unchanged or extended (5 MB cap, unsafe keys,
      `safeHttpUrl`, rebuild from known fields)
- [ ] No merge and no push to `main`
