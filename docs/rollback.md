# Roll back a published batch

How to undo a published batch that broke the live site. This is a guideline
for the auditor (who publishes) and anyone helping. Prefer the smallest fix
that works: if a quick fix forward is easy, publish that as the next approved
batch instead.

Rollback, like publishing, happens only when Kale asks, in his own words, in
the session.

## What the setup allows

- `main` is the live site. A push to `main` runs "Deploy to Cloudflare Pages"
  (`.github/workflows/deploy-cloudflare-pages.yml`), which builds the portal
  and the apps that changed from `main` and deploys them to Cloudflare Pages,
  after deploying the relay if it changed,
  after Kale approves the `cloudflare-pages` environment. A push that touches
  none of their files does not deploy.
- The "Protect main" and "Protect next" rulesets block deletion and
  non-fast-forward pushes. So **never rewind, reset or force-push `main` or
  `next`**. A rollback is always a new commit on top.
- `main` moves by the auditor's approved publish, which fast-forwards it
  from `next` (`release.mjs publish`). `next` takes changes by PR.
- Each published batch is tagged `batch-YYYY-MM-DD` (with a letter suffix for
  more than one a day). The root `CHANGELOG.md` lists each batch.
- The daily lists live in Cloudflare KV, not in the repo. Reverting code does not change the lists
  stored there.

## Steps

1. **Find the target.** `git fetch origin --tags`, then
   `git tag -l 'batch-*'`. Pick the bad batch's tag and the batch tag before
   it (the state to return to). Check the root `CHANGELOG.md` to see what
   each batch changed.
2. **Check user data first.** See "Users' saved data" below. If the bad batch
   raised an app's database version, rolling that app back can stop it from
   opening. Tell Kale before going further.
3. **Make a revert branch from `origin/next`.** Revert the bad batch's
   commits, newest first:

   ```bash
   git switch -c <bot>/rollback-<batch> origin/next
   git log --oneline <previous-batch-tag>..<bad-batch-tag>
   git revert --no-commit <newest> ... <oldest>
   ```

   - For a merge commit (`prepare` sometimes adds "Merge main into next
     before the batch"), add `-m 1`.
   - Leave earlier daily list data commits alone. If a revert touches
     the old `apps/couch/public/data/` or `apps/loft/public/data/` files, use
     the current lists from Cloudflare KV.
   - Expect conflicts in `CHANGELOG.md` files, versions and `public/sw.js`,
     because the release commit folds and bumps them. Resolve them with the
     next two steps. Leave out the release commit itself
     (`docs(repo): record the ... batch`); the new batch gets its own.
   - If `next` has later work that depends on the reverted code, resolve the
     conflicts and keep that later work where it still makes sense. If later
     work on `next` must not go live yet, stop and ask Kale, because the
     publish ships all of `next`.
4. **Bump service worker caches.** In each app whose shipped files changed,
   raise `<app>-shell-vN` in `public/sw.js` above the bad batch's number
   (for example `v12` back to `v11` becomes `v13`). The restored files carry
   the old number, and a higher number makes sure installed apps drop the bad
   cached files.
5. **Keep versions moving forward.** The revert also brings back the old
   `package.json` and lockfile versions. Set each reverted app's version back
   to the one it had on `next` before the revert (a version-only edit). Otherwise
   `prepare` sees a version that differs from `main`, keeps the old number,
   and the app's version goes backwards. With the current number kept,
   `prepare` bumps it as usual.
6. **Record it.** Add a line under `[Unreleased]` in the root `CHANGELOG.md`
   and in each reverted app's `CHANGELOG.md`, saying which batch was reverted.
7. **Open a PR into `next`**, titled as a revert of the batch, and let CI
   ("Build and test apps") pass. Build the reverted apps locally with
   `HP_SUBDOMAIN=1 npm run build` and check
   them with saved data shaped like a user's (see below).
8. **Merge and publish as a new batch.** After Kale approves, merge the PR
   into `next`, then publish `next` with the usual release steps in
   [auditor.md](auditor.md) ("Release batches": `plan`, `prepare`,
   `publish`, `tag`). The push to `main` starts the Deploy run, and Kale
   approves that run on the GitHub website. The rollback gets its own new
   batch tag. Do not move or delete the old tags.
9. **Check the live site.** Confirm the affected apps load and show saved
   data, and tell Kale it is live.

## Users' saved data

- Rolling back app code does not delete users' data. Service workers only
  delete their own Cache Storage entries (never IndexedDB or
  `localStorage`), and the apps delete their database only on **Reset app
  data**.
- The risk is data a newer version wrote that the older version cannot read:
  - **Database version.** An app opens its IndexedDB database at a fixed
    version. If the bad batch raised that version, the older code asks for a
    lower version, IndexedDB refuses (a `VersionError`), and the app shows
    its startup failure screen instead of the data. The data stays on the
    device, and publishing forward again brings it back. This happened with
    achievements: batches up to `batch-2026-12-10b` opened the databases at
    version 1, and `batch-2026-12-10c` raised Couch, Loft, Shed, Turn and
    Wad to version 2 (Stall from its first batch, `batch-2026-12-13`).
    Check each affected app's `DB_VERSION` / `DATABASE_VERSION` at the bad
    batch and at the target.
  - **Changed records.** If the bad batch changed how records are stored,
    the older code may skip, drop or misread records it doesn't know. Look
    at the batch's storage changes, and test with data saved by the newer
    version.
- Suggest that Kale export a backup from the affected apps before the
  rollback if he can still open them. Only he can decide whether that is
  worth asking users to do.

## Gaps

- **No one-step rollback.** Nothing redeploys an old batch on its own.
  `deploy-cloudflare-pages.yml` builds the commit it runs on. Re-running an
  old Deploy run could put an old build back for a while, but `main` would
  still hold the bad batch, and the next publish would deploy it again. Use
  the revert above.
- **Relay (Cloudflare).** The relay deploys through "Deploy to Cloudflare
  Pages", before the apps. If the reverted changes include `apps/couch-relay/`,
  the rollback's publish deploys the restored relay first. Relay changes are
  additive by default, so the newer relay usually still works with the older
  apps.
- **Tags.** `batch-2026-12-13c` has a changelog heading but no batch tag, so
  use the changelog heading's commit if a needed tag is missing.
