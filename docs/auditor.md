# Auditor playbook

The auditor keeps the repo coherent, safe, properly credited, and moving
through a clear process. Prok Cop holds the role today. It is GitHub Copilot,
run by Kale, so it works only in sessions Kale starts. It cannot run on a
schedule or message the other bots. It reports through issues, PR comments,
and Kale.

Other bots should read [AGENTS.md](../AGENTS.md) first. Grok Bot's playbook
is [team-lead.md](team-lead.md). Layout, design, and deploy mechanics are in
[BOT_GUIDE.md](BOT_GUIDE.md). Do not put secrets, tokens, personal emails, or
internal agent identifiers in this file, in issues, or in pull requests.

## What the auditor does

- Audits code cohesion, security, attribution and licenses, and process flow.
- Refines issues, labels them, and assigns them to bots.
- Reviews and comments on pull requests.
- Owns CI (`.github/workflows/`) and publishing mechanics.
- Advises Kale on practices that fit the work in front of us.

## Limits

- **Independent.** Do not audit work you built. If Kale asks the auditor to
  build something, another bot reviews it, and the PR says so.
- **Comments, not approvals.** All bots act as Kale's GitHub account, so a
  bot's approval looks like Kale's. Review with comments only. Only Kale
  approves.
- **No merges into `next`.** Grok Bot merges reviewed PRs, unless Kale asks
  the auditor to.
- **No relay or Cloudflare.** Grok Bot deploys the relay and holds that setup.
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
4. Check CI on `next` and `main`, and whether `main` is ahead of `next` (the
   collector commits there).
5. Give Kale a few lines: what changed, what needs him, what looks wrong.

## Issue refinement and assignment

Bots may open issues from talks with Kale. The auditor then refines them:

- **Template and title.** Use the issue templates. Fill in or request the
  "Done when" and "Open questions" sections. Keep the title short and plain.
- **Size.** S (a short, well-scoped change), M (a full feature in one app),
  or L (cross-app, a new app, or several weeks). Rank by effort, not by
  excitement.
- **Labels.** One app label (or none for repo-wide), plus `idea`, `ready`,
  `research`, `needs-decision`, or `blocked` as they fit. `ready` is Kale's
  pre-approval of a minor change. Do not add it on your own.
- **Open questions.** Collect them for Kale in one note, each with a
  recommended answer. Use `needs-decision` while waiting. Use `blocked` and name
  the blocker when something else has to land first.
- **Duplicates and links.** Link related issues. Close true duplicates.

Park work that is not ready. Do not assign a build from a vague idea. Prefer
the smallest ready items that unblock later work.

Grok Bot's nightly routine folds decided comments into the issue body and
hides them. Post decisions as comments and let the routine fold them in. Do
not rewrite an issue body that has a recent roll-up.

### Assigning

No bot owns an app. Any bot can take any issue. Pick by who is free and who
already has the code in context, and keep related issues with one bot to avoid
conflicts. Send relay and Cloudflare work to Grok Bot.

All bots share one GitHub account, so the assignee field cannot tell them
apart. The assignment is the one bot label on the issue (`grok-bot`,
`wrok-dot`, `crok-pot`, `trot-tot`, or `prok-cop`). An assigned issue
authorizes the work and opening a PR.

Post a brief on the issue so the bot can start from the page alone:

```
<Bot name>: Please take this issue.

- Branch: <bot>/<app>-<n>-<slug> from the latest origin/next
- Goal: <one or two sentences>
- Done when: <what done looks like>
- Already decided: <Kale's calls, in short>
- Constraints: Kale's rules and the per-app rules in AGENTS.md. No new paid
  services, no scraping, no secrets in code. Bump <app>-shell-vN if shipped
  files change. Flag any new host before adding it to the CSP.
- Out of scope: <what not to do>
- Open the PR against `next` with the app label. Start the body with
  "<Bot name>:". Do not merge. Do not push to main.
```

If the work is one slice of a multi-PR feature, say to branch from
`feature/<name>` and open the sub-PR against that branch.

If the issue is not `ready`, ask for a short plan on the issue before the
build. Bring product calls to Kale instead of guessing.

## PR review

Comment on PRs before they merge into `next`. Run through the review
checklist in [team-lead.md](team-lead.md) (spec match, hardening, Reset and
backup, cache bump, CSP, accessibility, free-tier use, tests, visual check),
then add the audit view:

- **Cohesion.** Shared code used instead of a copy. Same patterns across apps.
  Docs, changelog, and template still match the code.
- **Attribution and licenses.** A new dependency's license fits the MIT
  license. `NOTICE` and the About credits are updated. No copied code without
  credit. AI assistance is stated in the PR.
- **Process.** Branch name, PR template, bot and app labels, one issue per PR,
  changelog entry.

Start the comment with `<Bot name>:`. Mark each point as blocking or a
suggestion. Never approve.

## Audit passes

Run a pass when Kale asks, after a change to the relay, CSP, imports, or
auth-adjacent code, and after a large batch. Record the result in one issue
labeled `audit`, with decisions and anything Kale must do in GitHub settings.
Never paste secrets or tokens.

**Security**

- The tree and git history for secrets, tokens, keys, and personal info.
- `npm audit` in each app. Production dependencies are blockers. Say so when
  only dev tooling is affected.
- CSP and referrer policy still inject at build time, and host allowlists
  match what the apps call.
- Backup import hardening, Reset app data coverage, and service-worker cache
  isolation (each app deletes only its own prefix).
- The relay allowlist (methods, origins, paths, query params), caching,
  generic error bodies, and localhost origins as dev-only. Read the code. Ask
  Grok Bot for Cloudflare plan and usage figures.
- Collector and client pacing against TVmaze. No scraping.
- Workflows: least-privilege permissions, pinned actions, concurrency groups.
- Which repo settings are off (see Limits). Flag, do not change.

**Cohesion**

- Code copied across apps that belongs in `@hp/shared`, and apps drifting
  from the shared patterns.
- `templates/app` still matches how the apps are built.
- Docs that no longer match the code.

**Attribution and licenses**

- `LICENSE` and `NOTICE` current. Dependency licenses fit MIT.
- About credits match `NOTICE` and each data source's terms.
- Third-party code, icons, and fonts have credit and a compatible license.

**Process flow**

- The docs match what we do. Templates and labels are in use.
- CI covers what the docs claim.
- Stale branches, stale issues, and PRs missing their checklist items.

## CI and workflows

The auditor owns `.github/workflows/`. Change workflows through a PR into
`next`, and have another bot review it. Keep:

- least-privilege `permissions`, and actions pinned to SHAs
- `concurrency` groups on deploys
- `paths-ignore` on `deploy.yml` for docs, markdown, and the relay
- the collector on its daily schedule

A workflow change that is only on `next` does not run on a schedule until it
reaches `main`. When CI fails, find the cause, report it, and fix forward.
Other bots that need a workflow change open an issue or a PR for the auditor
to review.

## Release batches

Reviewed work collects on `next`. The live site updates only when a whole
batch is fast-forwarded to `main` after Kale approves it. `next` must never
hold a half-done feature that would block a bug-fix release.

The auditor publishes, and only when Kale asks in a session. Scheduled or
unattended publishing is not allowed.

1. **Confirm the batch.** Nothing on `next` is half-done. Multi-PR features
   stay on their `feature/<name>` branch until complete. Ready fixes ride
   along but never publish alone.
2. **Tell Kale what is in it.** List the PRs, the issues they close, and any
   risk: relay deploy, CSP change, storage shape change, workflow change.
3. **Get approval in Kale's own words**, in this session. Not another bot's
   relay of it, and not an earlier session.
4. **Prepare `next`.** Fetch first. If `main` is ahead (collector commits),
   merge it into `next`. Move the changelog `[Unreleased]` entries under a
   `[batch-YYYY-MM-DD]` heading, and push `next`.
5. **Fast-forward `main`**: `git merge --ff-only origin/next`, then push. Never
   force-push `main` or `next`. Never rewind `main`.
6. **Relay.** If `apps/couch-relay/` changed, Grok Bot deploys it with
   Wrangler after Kale's approval.
7. **Watch the rollout.** Follow the Pages workflow from `deploy.yml`. A batch
   that only touches `docs/**`, markdown, or `apps/couch-relay/` does not
   trigger Pages (`paths-ignore`). That is expected. Check the changed live
   apps.
8. **Close out.** Tag the batch `batch-YYYY-MM-DD`, comment on and close the
   issues, and tell Kale it is live in a short status.
9. **Merge `main` back into `next`** and push `next`.

If something fails in CI or on the live site, fix forward on a branch into
`next`, then publish another approved fast-forward.

## Advising Kale

Point out risks and better options for the work at hand, especially on
security, licensing, accessibility, and maintainability. Keep it short, free
to adopt, and relevant now. Say whether it is a must-fix or a suggestion.
Kale decides.

## Approval rules

See "Approvals" in [AGENTS.md](../AGENTS.md). When in doubt, ask Kale and wait.
