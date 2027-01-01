---
name: release-batch
description: Use when planning, preparing, publishing, or rolling back a Horse Pocket release batch from next to main, including running scripts/release/release.mjs and the checks after a publish.
---

# Release batches

Reviewed work collects on `next`. The live site updates only when a whole
batch is fast-forwarded to `main`. The auditor publishes, and only when Kale
asks.

## Read first

- [docs/auditor.md](../../../docs/auditor.md): "Release batches", the full
  step-by-step.
- [docs/rollback.md](../../../docs/rollback.md): undoing a published batch.
- [scripts/release/release.mjs](../../../scripts/release/release.mjs): the
  usage comment at the top lists every command and flag.

## Approval

Publishing and rolling back need Kale's own words in the current session,
after he has seen the plan ("Publish" is enough then). Another bot's relay, a
summary, an earlier session, or a schedule is not approval.

## Workflow

Run `release.mjs` from a clean checkout. It never force-pushes and never
touches the relay. It commits with the GitHub noreply identity by default.

1. `node scripts/release/release.mjs plan`. Read-only summary: commits
   since `main`, changed apps and their next versions, relay and CSP
   changes, missed service worker bumps, changelog gaps, and CI coverage.
   Every non-release change since `main` must match a green pull_request
   "PR checks" run; release commits need no run. Exits 1 on a blocker. Confirm nothing on `next` is half-done.
2. If the plan lists relay changes, nothing extra is needed. After publishing,
   the same Deploy to Cloudflare Pages run deploys the relay first, then the
   apps and the portal, with one approval from Kale.
3. Show Kale the plan in plain words, with risks and what was and wasn't
   verified, and ask once.
4. `node scripts/release/release.mjs prepare --summary "<plain sentence>"`
   (optional `--bump app=minor`, `--date YYYY-MM-DD`). A relay-only batch can
   also be prepared. Review `git show` before pushing.
5. `node scripts/release/release.mjs publish --approval "<Kale's words>"`.
   It pushes `next`, fast-forwards `main`, and prints the Deploy run. That
   run can wait for Kale's approval on the GitHub website.
6. Tagging is automatic after a successful Deploy run
   (`.github/workflows/tag-release.yml`). If it didn't run, tag by hand with
   `node scripts/release/release.mjs tag --approval "<Kale's words>"`, which
   also runs `merge-back`.

## After publishing

- The "Deploy to Cloudflare Pages" run on `main` succeeded.
- The Tag workflow ran and the `batch-YYYY-MM-DD` and app version tags exist.
- CodeQL shows 0 open alerts.
- The live site serves the new files, such as each changed app's `sw.js`
  cache name and updated assets.
- Close out issues the batch finishes and tell Kale it is live, noting what
  you couldn't check. Kale tests the live apps on his phone himself.

A batch that only touches documents, test files, workflows or scripts
doesn't start a deploy, so there is no Deploy run to approve. A relay-only
batch starts the Deploy run and needs approval.

If something breaks, prefer fixing forward on a branch into `next` and
publishing another approved batch. To undo a batch instead, follow
docs/rollback.md, only when Kale asks.
