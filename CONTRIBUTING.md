# Contributing to Horse Pocket

Thanks for considering a contribution. Horse Pocket is a set of free, local-only
web apps. Please read this guide before you open an issue or pull request.

By participating, you also agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Principles

Every app, and every contribution, should stay true to these:

- **Free.** No paid services, ads, upsells, or features that would force a paid
  plan. Use free APIs and free tiers only.
- **No accounts.** Do not add logins, identity providers, or user databases.
- **No tracking.** Do not add analytics, advertising, or fingerprinting without
  a documented project decision and a privacy-policy update.
- **User data stays on the device.** Save data in the browser (or a later
  on-device app). Do not send personal data to a server. A small network call
  for public reference data (for example, a movie search) is allowed when it is
  already established and documented. New network calls or services need
  discussion first.
- **Conservative, neutral design.** Follow the device light and dark setting
  (`prefers-color-scheme`). Do not add a theme toggle unless the owner asks.
  Keep wording short and plain. Reuse the existing chrome and theme tokens.
- **Shared scaffold.** New UI chrome, storage helpers, and new apps should use
  [`packages/shared`](packages/shared) and follow [docs/BOT_GUIDE.md](docs/BOT_GUIDE.md).
  Start a new app from the template in [`templates/app`](templates/app).
- **Shared export format.** When you add or change saved data, keep it
  compatible with the shared Horse Pocket
  export format.

The repository owner has final say on what ships to the live site or a later
store listing.

## Where to start

1. Look for an existing issue, or open one (use the bug or feature template).
2. Wait for agreement on approach before starting a large change.
3. Branch from the latest `origin/next` (not `main`).
4. Open a small pull request that targets `next`.
5. Keep the work on `next` until the owner approves a release batch. A merge
   to `next` is not a live publish.

Do not push to `main`. A push to `main` publishes the live site.

## Branching

This repo uses a trunk-style flow with a staging branch:

| Branch | Role |
| --- | --- |
| `main` | Live site. Published once per approved release batch, by fast-forward from `next`. Never force-push. |
| `next` | Staging. Finished, standalone work lands here through pull requests. CI runs on each pull request, not again when it merges into `next` (#34, #71). |
| Short-lived feature branches | Your work. Branch off the latest `origin/next`. |
| `feature/<name>` | Optional, for a change that needs several pull requests. Sub-PRs target this branch; it merges to `next` only when the whole feature is complete. |

After a batch is published, `main` is merged back into `next` only if it has
commits `next` lacks (for example, earlier daily list commits to `main`). Otherwise there
is nothing to merge.

### Branch names

Two official forms are used. Both are short-lived and target `next`.

**Contributors** use:

```text
<type>/<issue#>-<short-slug>
```

Types: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `ci`.

Examples: `feat/59-statement-import`, `fix/22-watchlist-sort`,
`docs/47-governance-docs`.

**Project bots** use:

```text
<bot>/<app>-<issue>-<slug>
```

Example: `wrok-dot/couch-22-watchlist-sort-filter`. Repo-wide bot work may
omit the app or issue (`grok-bot/agents-md`).

Do not mix the two styles on one branch. Either form is accepted in review.
A change that needs several pull requests may still use `feature/<name>`,
as described above.

## Commit messages

Follow [Conventional Commits 1.0](https://www.conventionalcommits.org/en/v1.0.0/),
with an app or area scope, and reference the issue:

```text
feat(shed): add meal planner (#21)
fix(couch): keep shows visible until episodes load (#9)
docs(repo): add the contribution guide (#47, #56)
```

Scopes we use: `portal`, `couch`, `shed`, `wad`, `loft`, `turn`, `stall`, `bleat`, `leaf`, `pffft`, `tencryption`, `sift`, `stable`, `founding`, `jockey`, `shared`, `relay`, `ci`,
`repo`. Use `repo` for repository-wide docs and tooling.

Keep commits focused. History before this guide was more informal; new work
should follow this format.

## Pull requests

- Target `next`, unless you are on a `feature/<name>` branch.
- One issue per pull request, kept small enough to review.
- In the body, name each issue the PR finishes with `Closes #N` (one keyword per issue, for example
  `Closes #12` and `Closes #15`). When the PR merges into `next`, the Close linked issues workflow closes
  them; GitHub only does this itself for PRs into `main`. Use `Refs #N` for issues the PR only helps.
- Use the pull request template checklist.
- Title and body: bot accounts start with `<Bot name>:` (for example
  `Grok Bot:`). Human contributors do not need that prefix.
- Tests and builds must pass locally. CI must be green, and the branch must be
  up to date with `next` before merging.
- At least one review is required: the auditor reviews every PR with
  comments, and the repository owner approves what is merged and published.
- Squash merge, using a Conventional Commits subject.
- Check your local production build before asking for review. (There is no
  hosted `next` preview.)
- Do not merge your own pull request, and do not push to `main`.

If a pull request changes user-visible UI, include screenshots at 360px and
1280px, in light and dark mode. Test those widths before you open the PR.

## AI use

AI-assisted contributions are welcome.

- The human who opens the pull request is responsible for understanding,
  testing, and the license of every change.
- Disclose AI assistance in the pull request (the template has a checkbox).
- Do not paste secrets, tokens, private keys, or other people's personal data
  into an AI tool.
- Do not submit AI-generated text or code that copies copyrighted material.
- Bot accounts identify themselves: issue and pull request titles and bodies
  start with `<Bot name>:`.

## Versioning

Each app, including the portal, has its own [Semantic Versioning](https://semver.org/)
number in that app's `package.json`. Current apps are still in `0.x` (the
public API may change). Wad was normalized to `0.1.0` when it was rebuilt
(#58).

- Record notable changes in that app's `CHANGELOG.md`, using
  [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
- Repo-wide and release-batch notes go in the root [`CHANGELOG.md`](CHANGELOG.md).
- When an app's version is published, tag it as `<app>-v<version>`
  (for example `couch-v1.2.0`, `portal-v0.2.0`).
- When a release batch is published to `main`, also tag the batch
  `batch-YYYY-MM-DD`, as planned in #34. Do not retag; bump the version and
  add a new tag.
- Move items out of `Unreleased` in the changelog when the version or batch
  is tagged.
- Changes limited to test files or to an app's `README.md` and `CHANGELOG.md` don't bump that app's
  version, create a tag, or redeploy it.
- `scripts/release/release.mjs` does the version bumps, changelog folding,
  push and tagging for a batch (see "Release batches" in
  [docs/auditor.md](docs/auditor.md)). Don't bump versions or fold the
  changelog by hand in a feature PR unless the PR needs it.

### Shared library (`@hp/shared`)

`packages/shared` has its own SemVer, changelog, and tags (`shared-vX.Y.Z`).
There is no npm workspace and nothing is published to npm or GitHub Packages.
GitHub Actions artifacts are not used either: they expire, and they are not a
package registry.

The current source lives in `packages/shared/src`. Released versions are
frozen snapshots in `packages/shared/published/<version>/`. Each app pins the
snapshot it uses with a `file:` dependency, for example:

```json
"@hp/shared": "file:../../packages/shared/published/0.1.0"
```

That pin is real: building an app uses only the snapshot it declared, so a
newer shared change does not land in that app until it upgrades. Apps may
stay on an older shared version. Breaking changes require a major bump
(`1.x` to `2.0.0`, or a breaking `0.x` minor, called out in the changelog).

Publishing `@hp/shared` to npm is an optional later step, not set up now.

**To release a new shared version**

1. Update `packages/shared/CHANGELOG.md` (move items out of `Unreleased`).
2. Set the same new version in `packages/shared/package.json` and
   `packages/shared/src/version.ts`.
3. From `packages/shared`, run `npm run snapshot`. This writes
   `published/<version>/`. Do not overwrite an already-shipped snapshot.
4. Open a pull request to `next`. After the owner publishes a release batch
   to `main`, tag `shared-v<version>` on that publish commit (for example
   `shared-v0.2.0`). Do not retag.

**To upgrade an app**

1. Point that app's `@hp/shared` dependency at the new
   `file:../../packages/shared/published/<version>` folder.
2. Run `npm install` in the app so the lockfile updates.
3. Adjust the app if the shared API changed, add a changelog entry, and
   show the new `SHARED_VERSION` in About (it comes from the snapshot).

**Old snapshots.** Keep the current version and one or two before it, for
rollback, plus any snapshot an app or `templates/app` still pins. Delete the
rest in a cleanup PR. Before deleting, search for the folder name: some app
tests import a snapshot's files by path, so point them at a kept version first.
A deleted snapshot stays in git history and under its `shared-v<version>` tag.

## Testing

- Add tests for logic you change or add (parsers, storage, sorting, and other
  non-visual rules).
- Run `npm test` in each app you touch. Every app, including the portal, has tests.
- Run `HP_SUBDOMAIN=1 npm run build` in every app you touch (`npm run build` for the portal),
  and `npm run lint` if the app has a lint script.
- Treat manual light/dark and width checks as required.
- PR checks lint, build and test only the apps whose folder or pinned `@hp/shared` snapshot changed
  (see "CI and deploy per app" in [docs/BOT_GUIDE.md](docs/BOT_GUIDE.md)). A change only to an app's
  `README.md` or `CHANGELOG.md` checks no app, and a change under `scripts/` runs the script tests.
  The required check "Build and test apps" still reports on every pull request into `next`.
  The deploy builds and tests the apps it deploys. A failing test should block the change.
- Run `node --test scripts/ci/*.test.mjs` after changing `scripts/ci/` or `.github/ci-apps.json`.

## Security

- Never commit secrets, tokens, or personal data. The TMDB token and any
  future Worker secrets live as Cloudflare Worker secrets or
  environment variables, never in the repo or a site build. Any other
  kind of secret needs a store Kale has approved (see `AGENTS.md`).
- Do not log secrets.
- If you need a new network host, say so in the pull request and add it to
  that app's Content-Security-Policy only after it is approved. Test the
  built site for CSP violations.
- Keep `localStorage` keys and Cache Storage names prefixed per app
  (`bleat_`, `couch_`, `founding_`, `jockey_`, `leaf_`, `loft_`, `pffft_`, `shed_`, `sift_`,
  `stable_`, `stall_`, `tencryption_`, `turn_`, `wad_`, `portal_`, and matching cache prefixes). Never call
  `localStorage.clear()` or delete every cache. New keys must be covered by
  **Reset app data** and by backup export/import.
- Report vulnerabilities privately, as described in
  [SECURITY.md](SECURITY.md). Do not open a public issue for a security
  report.

## License

Contributions are offered under the [MIT License](LICENSE). Do not add code
you do not have the right to license that way. Update [NOTICE](NOTICE) when
you add a dependency or a third-party data source, and add any required
in-app credit.

## Questions

Open a GitHub issue. Do not include personal data in a public issue. Internal
bot workflow lives in [AGENTS.md](AGENTS.md) and [docs/BOT_GUIDE.md](docs/BOT_GUIDE.md);
this document is the source of truth for contribution standards.
