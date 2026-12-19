# Changelog

All notable changes to the Horse Pocket repository are documented here.
Per-app notes live in each app's own `CHANGELOG.md`.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/)
per app. The shared library is tagged `shared-vX.Y.Z`. Published site batches are also tagged `batch-YYYY-MM-DD` (#34).

## [Unreleased]

## [batch-2026-12-18] - 2026-12-18

Portal 0.8.1, Wad 0.6.2. Wad's new stack-of-bills icon, on Wad and the portal.

## [batch-2026-12-17d] - 2026-12-17

Couch 0.9.0, Wad 0.6.1, Shed 0.16.1, Loft 0.9.0, Turn 0.5.1, Stall 0.4.0, Bleat 0.1.3. Shared header bell and Alerts sheet for Stall and Couch, new-book alerts for followed authors in Loft, Install moves out of the header in every app, and Stall's repeat Every field and History fixes.

## [batch-2026-12-17c] - 2026-12-17

Bleat 0.1.2. Fix intermittent Bleat speech model load failures, clear the Voice transcript on close/tab switch, and shorten model error messages

## [batch-2026-12-17b] - 2026-12-17

Bleat 0.1.1. Bleat 0.1.1: the speech model download skips the service worker and resumes after a dropped connection; tags can be added from Edit tags.

## [batch-2026-12-17] - 2026-12-17

Portal 0.8.0, Bleat 0.1.0. New app: Bleat, notes you speak, turned into text on your device. A Bleat tile on the portal. Shared 0.20.0 progress ring for slow on-device work. Batches are now tagged automatically after the deploy.

### Added

- `.github/workflows/tag-release.yml` tags the batch and each app version when the Deploy run on `main` succeeds, so the release no longer needs a manual `tag` step. `release.mjs tag --auto --sha <commit>` does the work.

### Changed

- `release.mjs tag` tags the release commit instead of the tip of `main`, and looks for the Deploy run on either, so a collector commit after a publish no longer blocks it.

## [batch-2026-12-16c] - 2026-12-16

Couch 0.8.3, Wad 0.6.0, Shed 0.16.0, Loft 0.8.3, Turn 0.5.0, Stall 0.3.0. Shared 0.19.0: Wad, Turn and Stall keep one record per item and reload when another tab saves. Shed has a simpler camera-only Add food screen. Third-party license notices ship with every app. Closing keywords now close issues when a PR merges into next.

### Added

- `.github/workflows/close-issues.yml`: when a PR merges into `next`, it closes the open issues its body names with `Closes`, `Fixes` or `Resolves #N` and comments "Closed by #PR". GitHub only closes them itself for PRs into `main`. Built-in `GITHUB_TOKEN` with `issues: write` and `pull-requests: read`; no third-party action.

## [batch-2026-12-16b] - 2026-12-16

Couch 0.8.2, Wad 0.5.2, Shed 0.15.2, Loft 0.8.2, Turn 0.4.1, Stall 0.2.3. Shared 0.18.0: tapping a tab right after a swipe now works in every app.

## [batch-2026-12-16] - 2026-12-16

Couch 0.8.1, Wad 0.5.1, Shed 0.15.1, Loft 0.8.1, Turn 0.4.0, Stall 0.2.2. Shared 0.17.0 pinned top title bar and 0.16.0 sheets without a close X with red trash buttons across all apps. Couch Top cast on title pages, Upcoming tab tidy, Episodes start collapsed. Turn d2 stats and wheel starter lists. Stall All day checkbox and Add to calendar buttons. Relay workers.dev address turned off.

### Added

- `docs/rollback.md`: how to roll back a published batch with a revert PR into `next` and a new approved publish, never rewinding `main` (#34).

## [batch-2026-12-13c] - 2026-12-13

Stall 0.2.1. Stall shows its icon in the header next to the name.

### Changed

- `templates/app` shows the app icon (`favicon.svg`) in the header next to the app name, like the other apps.

## [batch-2026-12-13b] - 2026-12-13

Portal 0.7.1, Turn 0.3.1, Stall 0.2.0. Stall gets calendar sharing, optional times and title suggestions. Turn and Stall get their own icon colors, and both use the shared floating add button.

### Changed

- `templates/app` uses the shared floating add button (`FloatingAddButton`, as in Shed) as the app's Add action, with its spot saved like Shed's, so new apps start with it.
- Stall 0.1.1: the shared floating add button (as in Shed) replaces the Add buttons on both tabs, with its spot saved. See `apps/stall/CHANGELOG.md`.

## [batch-2026-12-13] - 2026-12-13

Portal 0.7.0, Stall 0.1.0. New app: Stall. Portal links to it.

### Added

- Stall MVP, a new app at `/stall/`: a list of things coming up, one-off or repeating, with Add to calendar (.ics download or Google Calendar link), built from `templates/app` on `@hp/shared` 0.15.0 (#156). It is in `.github/ci-apps.json` (PR checks and deploy), the portal (tile, FAQ, Privacy, Terms and Data Collection), the README, `AGENTS.md`, `CONTRIBUTING.md`, `docs/BOT_GUIDE.md` and `NOTICE`. See `apps/stall/CHANGELOG.md`.

### Changed

- `templates/app` brought up to current app conventions (#218): `@hp/shared` 0.15.0, TypeScript `^5.8.3`, the ESLint config and `lint` script, the header Install button and `.pill-btn`, `installName` on the side menu, neutral data-note wording, a manifest named "<App> from Horse Pocket" with placeholder PNG and maskable icons, an install toast only when the install isn't accepted, style helpers, an app config test, and technical README and CHANGELOG stubs for the copied app. The template's own guide moved to `templates/app/TEMPLATE.md`.

## [batch-2026-12-10c] - 2026-12-10

Couch 0.8.0, Wad 0.5.0, Shed 0.15.0, Loft 0.8.0, Turn 0.3.0. Achievements arrive in Couch, Wad, Shed, Loft and Turn, built on shared 0.15.0.

### Added

- Wad: six local achievements (Payday, Tax Time, Tracked, Future Planner, In the Black, Budget Boss) from the shared achievements module, with the locked menu entry, quiet toast and toast setting (#125). Wad moves to `@hp/shared` 0.15.0.
- Loft: local achievements from the shared module, using Loft's nine approved achievements (#126). Loft moves to `@hp/shared` 0.15.0.

## [batch-2026-12-10b] - 2026-12-10

Turn 0.2.0. Turn keeps its tab bar in place on phones after a spin, and the wheel can be swiped to spin.

## [batch-2026-12-10] - 2026-12-10

Portal 0.6.0, Turn 0.1.0. New app: Turn, a dice roller and wheel spinner. Portal links to it.

### Added

- `@hp/shared` 0.15.0: a fair random pick, `randomIndex(n)` and `pickRandom(items)`, using `crypto.getRandomValues` with rejection sampling, plus a `DieIcon` for random-pick buttons (#157). The `published/0.15.0` snapshot is included; the Couch and Loft die buttons and Turn (#158) adopt it in their own PRs.
- Turn 0.1.0, a new app at `/turn/`: a dice roller (d2 to d20, and d100 as two d10s, single or in groups of up to 10) and a wheel spinner with saved lists, built from `templates/app` on `@hp/shared` 0.15.0 (#158). Every result uses the shared fair pick. It is in `.github/ci-apps.json` (PR checks and deploy), the portal (tile, FAQ, Privacy, Terms and Data Collection), the README, `AGENTS.md`, `CONTRIBUTING.md`, `docs/BOT_GUIDE.md` and `NOTICE`. See `apps/turn/CHANGELOG.md`.

## [batch-2026-12-09d] - 2026-12-09

Portal 0.5.0, Couch 0.7.0, Wad 0.4.0, Shed 0.14.0, Loft 0.7.0. All five apps move to shared 0.14.0 with neutral wording, tab badges, and a consistent Install button and search button. Portal gets an FAQ page, and Shed shows shorter food names and package sizes.

### Added

- Wad: number badges on the Income, Taxes and Expenses tabs count the entries with a value entered; blank or zero rows don't count (#175 item 2, #209).
- Portal: a short FAQ page at `/faq/`, linked from the portal footer, with common questions and the troubleshooting text from #172.

### Changed

- Wad moves to `@hp/shared` 0.14.0: neutral wording, "Data" menu heading, "Install Wad from Horse Pocket" in the menu, no shared version in About, and Help in Couch's layout (#172, #160, #175).
- Portal: neutral wording on the home page, footer, and the Privacy, Terms and Data Collection pages (#172).

## [batch-2026-12-09c] - 2026-12-09

Couch 0.6.4, Wad 0.3.3, Loft 0.6.0. Loft can add a book by scanning its ISBN barcode. Couch and Wad move to the latest shared code, and Couch uses the new relay address.

### Added

- `scripts/release/release.mjs`: one script for the publish steps (`plan`, `prepare`, `publish`, `tag`, `merge-back`), with tests. It checks CI coverage, relay changes, CSP hosts and service worker bumps, bumps versions, folds changelogs, and refuses to push or tag without Kale's approval quoted (#205). "Release batches" in `docs/auditor.md` is shortened to match.
- `@hp/shared` 0.14.0: optional number badges on the shared `TabBar` ("99+" above 99), and an optional `installName` for the side menu's Install entry, so it can read "Install <App> from Horse Pocket" (#175 item 2, #160). Apps adopt it in their own PRs.

### Changed

- `@hp/shared` 0.14.0: the header search shows an icon-only magnifier submit button on every tab, About no longer shows the shared library version, the side menu's "Your Data" heading is "Data", and shared user-facing messages no longer say "browser", "this site" or "tap" (#172, #175 items 3, 7 and 10). The `published/0.14.0` snapshot is included; apps adopt it in their own PRs.

## [batch-2026-12-09b] - 2026-12-09

Shed 0.13.0. Barcodes are remembered on saved foods, scanned codes are cleaned up before lookup, and a USDA miss no longer leaves you stuck. Reload any open tab after this update. No relay or CSP change.

## [batch-2026-12-09] - 2026-12-09

Portal 0.4.3, Couch 0.6.3, Wad 0.3.2, Shed 0.12.0, and Loft 0.5.2. Shed gets food search and barcode lookup through the Horse Pocket relay to USDA FoodData Central, medication name suggestions, and the backup password checkbox. All apps show "from Horse Pocket" under the app name. The legal pages are updated for food search. CI now builds only the apps that changed. The relay already runs the USDA routes and `relay.horsepocket.com`. Shed adds `https://relay.horsepocket.com` to its CSP. Reload any open tab after this update.

### Added

- `@hp/shared` 0.13.0: a generic barcode reader and camera preset, moved out of Shed so Loft can reuse it (#104, #40). Apps adopt it in their own PRs.
- `@hp/shared` 0.12.0: local, just-for-fun achievements module (toast, menu entry, locked list). Apps adopt it in their own PRs (#49).

### Changed

- `@hp/shared` 0.11.0: the backup password is hidden behind a "Protect with a password" checkbox in the Your Data menu, with a confirm field and a note that a forgotten password can't be recovered. The encrypted file format is unchanged. The `published/0.11.0` snapshot is included; apps adopt it in their own PRs (#56).
- CI and deploys now build only the apps whose inputs changed (#161). An app's inputs are its folder, the frozen `@hp/shared` snapshot its `package.json` pins, and the CI files. PR checks run one job per changed app through a new reusable `app-build.yml`, and the required check "Build and test apps" always runs and reports (skipped apps count as passed). The Pages deploy still publishes the whole site: each app is built with a cache key from its inputs, an unchanged app reuses its last tested output, and the assemble step refuses to publish if any app's output is missing. The app list and rules live in `.github/ci-apps.json` and `scripts/ci/apps.mjs`, with tests. No app code changed.
- Portal: the legal pages (Privacy, Terms, Data Collection) now say "Last updated: 9 December 2026", because #191 added Shed food search through the relay to USDA FoodData Central. The date is one shared constant, `UPDATED` in `apps/portal/src/legal-content.ts`.
- CI change detection no longer hides renamed files (a file moved between apps selects both), and an optional `extraInputs` list per app adds other folders to an app's inputs. Couch, Shed, and Loft list `packages/shared/src`, because their tests import it (#161, review).
- Docs rule in `AGENTS.md`, `docs/BOT_GUIDE.md`, `docs/auditor.md`, and the PR template: user docs (About and Help) stay short and plain, technical docs (READMEs and repo docs) can be long and technical, and every PR updates both.

## [batch-2026-12-05d] - 2026-12-05

Couch 0.6.2 and portal 0.4.2. Couch's Upcoming tab now holds only the TVmaze schedule, and publisher RSS data is gone from the published data file. Reload any open tab after this update. No relay or CSP change.

### Removed

- Public RSS feeds from the Couch Upcoming collector, and the matching section of `NOTICE` (#169).

### Changed

- Secrets rule in `AGENTS.md`, `docs/team-lead.md`, and `CONTRIBUTING.md`: secrets are no longer required to live only as Cloudflare Worker secrets. The relay's secrets stay Worker secrets. Any other kind (for example Android signing keys) lives in a store Kale approves first (#57).

## [batch-2026-12-05c] - 2026-12-05

Couch 0.6.1, Wad 0.3.1, Shed 0.11.1, Loft 0.5.1, and portal 0.4.1 drop the temporary moving notice. Shared 0.10.0 is published. Reload any open tab after this update. No relay or CSP change.

### Removed

- The moving-to-horsepocket.com notice from `@hp/shared` (now 0.10.0), Couch, Wad, Shed, Loft, and the portal (#162). Shared snapshots 0.2.0 to 0.7.0 are deleted: nothing pins them (the portal stays on 0.1.0, `templates/app` on 0.8.0, and the apps move to 0.10.0). Couch, Loft, and Shed tests that imported old snapshots by path now use 0.10.0, and the Couch backup tests use the shared file format. `CONTRIBUTING.md` records which snapshots to keep.

## [batch-2026-12-05b] - 2026-12-05

Couch 0.6.0, Wad 0.3.0, Shed 0.11.0, Loft 0.5.0, and portal 0.4.0 are built for the root of horsepocket.com and are named "<App> from Horse Pocket". Publish only once the custom domain is active: this build does not load from the github.io address. The Couch relay change (#165) is already deployed. Reload any open tab after this update.

### Changed

- Couch, Wad, Shed, Loft, the portal, and `templates/app` build for the root of horsepocket.com (`/`, `/couch/`, and so on) instead of `/horse_pocket/…`. Publish this only after the custom domain is active, because the new build does not load from the github.io address (#162). `README.md` and `docs/BOT_GUIDE.md` use the new addresses. The four apps are named "<App> from Horse Pocket" in their install name and page title, and About and the template say "Made by Horse Pocket" (#160).

## [batch-2026-12-05] - 2026-12-05

Couch 0.5.1, Wad 0.2.1, Shed 0.10.1, Loft 0.4.1, and portal 0.3.4 carry a temporary moving notice and a service worker redirect fix. Shared 0.9.0 is published. Reload any open tab after this update. No relay or CSP change.

### Added

- Shared 0.9.0 and Couch, Wad, Shed, Loft, and portal: a temporary "Horse Pocket is moving to horsepocket.com at 9:00 pm EST on 4 Dec 2026, download a backup" message, since saved data belongs to one address and does not move (#162). Remove it after the move.

### Fixed

- The service workers in Couch, Wad, Shed, Loft, and `templates/app` fetch pages without the browser's HTTP cache and never store a redirected response, so a permanent redirect can't stick after the address it points to is removed (#162). `docs/BOT_GUIDE.md` has a "Moving the site to another address" section, including recovery that never clears site data.

## [batch-2026-12-04] - 2026-12-04

Couch 0.5.0, Wad 0.2.0, Shed 0.10.0, and Loft 0.4.0 save their data in their own IndexedDB database instead of the shared 5 MB `localStorage` (#140), and show a "could not save" message with a Download backup button. Portal 0.3.3 fixes the footer credit. Shared 0.7.0 and 0.8.0 are published. Each app moves its saved data across once on first start. Reload any open tab after this update. No relay or CSP change.

### Added

- Shared 0.7.0: apps can show a persistent message with a Download backup button when the browser refuses to save, and the menu shows how much browser storage is used. First step of the storage plan (#140). No app uses it yet.

- Shared 0.8.0: each app can keep its data in its own IndexedDB database instead of the 5 MB `localStorage`, with a one-time verified move of old data, a loading screen, and a 50 MB backup import cap. The app template uses it. Step 3 of the storage plan (#140). No app uses it yet.

### Changed

- Portal: the footer credit says "Built with help from AI tools." like the other apps, instead of naming one tool.

## [batch-2026-12-03b] - 2026-12-03

Shed 0.9.0 replaces the Add tab with an always-on Journal, adds one floating add button, food tags, Log again, and History search over every saved and logged food. Shared 0.6.0 adds `FloatingAddButton`. Dependabot ignores major TypeScript bumps. No relay or CSP change.

### Changed

- Dependabot ignores major `typescript` updates in every npm directory until the apps are moved to TypeScript 7 on purpose. TypeScript 7 removes `baseUrl` and `typescript-eslint` does not support it yet, so the grouped weekly PRs for Loft, Wad, Couch, portal, and Shed were failing (#131).

### Added

- Shed: a Journal tab, one floating add button for food and journal entries, food tags, name suggestions, Log again, and History search over every saved and logged food (#117). The Journal is now always on. Shared 0.6.0 adds `FloatingAddButton`. No relay or CSP change. Shed's service worker cache is bumped to `shed-shell-v16`. See `apps/shed/CHANGELOG.md`.

## [batch-2026-12-03a] - 2026-12-03

Shed 0.8.0 adds an optional Journal and header search. Couch 0.4.0 moves its search to the header. Dependabot is set up to open weekly update PRs against `next`. No relay, shared or CSP change.

### Added

- `.github/dependabot.yml`: grouped weekly npm and GitHub Actions updates targeting `next`, one open PR per package directory (#34). Frozen `packages/shared/published/` snapshots are not included.
- NOTICE links each data source's official terms or API page next to the caching and collector rules (TMDB, JustWatch, TVmaze, Open Library, Internet Archive, public RSS feeds, and USDA FoodData Central for a possible later Shed lookup) (#100).
- Shed Journal (#42), off by default and turned on in Profile: Medication, Thoughts, and Note entries added from an expandable **Add journal entry** card on the Add tab, shown in History on their day, with a collapsed Journal card on the day (entry count, then title and time; a medication's details show a last-taken note) and a "last taken" line per medication at the top of History (a medication drops off 30 days after its last entry). History's meal cards now start collapsed. The legal notice mentions the Journal. Journal entries never change calories. Saved under `shed_journal_v1`, included in backup and import, and cleared by Reset. Shed's service worker cache is bumped to `shed-shell-v15`. See `apps/shed/CHANGELOG.md`.

## [batch-2026-12-02e] - 2026-12-02

Loft 0.3.0 works and looks like Couch for books, and portal 0.3.2 updates the privacy text to match. No shared, relay or CSP change.

### Changed

- Loft 0.3.0 works and looks like Couch for books (#108): Readlist and Finished markers, a Finished eye that hides finished books by default, an Add button with an ISBN-checking add card, and Couch-style Readlist, Discover, Upcoming, and book card. Loft is the first app on `@hp/shared` 0.4.0's header search, sort menu, and filter chips. Saved Readlists and older backups are migrated in place. See `apps/loft/CHANGELOG.md`.
- Portal 0.3.2: the privacy text mentions Loft's Finished marks and ISBN lookups (#108).

## [batch-2026-12-02d] - 2026-12-02

Shed 0.7.1 moves its camera and label reading onto `@hp/shared` 0.5.0 with no change in how scanning works. Loft is not wired to the shared camera yet (#104).

### Added

- `@hp/shared` 0.5.0 (#109): the live camera (`CameraScanner`, frame checks, and `camera.css`), a lazy on-device text reader (`createOcrReader`), and `copyOcrAssets` for the OCR files, moved out of Shed so any app can use them. The app passes its own frame, limits, hint wording and Tesseract import, so shared has no limits of its own. Loft is not wired to it yet (#104).

### Changed

- Shed 0.7.1 moves from `@hp/shared` 0.3.0 to 0.5.0 and uses the shared camera and OCR (#109). Its label frame, hints and limits are unchanged, and the built OCR files and Tesseract chunk are byte-identical. Service worker cache `shed-shell-v13`. See `apps/shed/CHANGELOG.md`.

## [batch-2026-12-02c] - 2026-12-02

Loft 0.2.0 reads daily lists built by the collector, and gets book details and a Readlist-only manual add. Portal 0.3.1 updates the privacy text to match. `@hp/shared` 0.4.0 adds header search, a sort menu and filter chips, but no app uses them yet. The daily collector workflow now also builds Loft's lists.

### Added

- Loft's shared Upcoming list and weekly Discover Popular list are built by the daily collector (#98). See `apps/loft/CHANGELOG.md`.
- `@hp/shared` 0.4.0: a header search plus a configurable sort menu and filter chips (#44, #23), and `ModalSheet`'s optional `titleAside` slot (same behavior as the 0.3.0 edit on #105). Apps stay on their current pin. Wiring them is a later change.
- `docs/principles.md`: themes in how Kale decides, for bots with no prior
  context, linked from `AGENTS.md`.

## [batch-2026-12-02b] - 2026-12-02

Loft is new and live. Shed and Couch move onto the app template and `@hp/shared` 0.3.0, Shed gets a History tab, a forward-only Plan, a water counter and food editing, and the relay gets a rate limit, logs and an edge cache (deployed separately).

### Added

- The relay limits how fast one client can call it (#81): 60 requests per 10
  seconds and 150 per minute, with a short `429` when a limit is hit. Normal
  Couch use is under both. Needs a relay deploy: see
  `apps/couch-relay/README.md`.
- The relay logs limiter errors and blocked requests, and Workers Logs is on
  (#81). It also edge-caches every allowed route: Discover and trending for
  4 hours, search for 1 hour, and details, providers, and configuration for
  24 hours (#93). Needs a relay deploy, nothing to publish: see
  `apps/couch-relay/CHANGELOG.md`.
- Loft, a new book app (#19), built from the app template on `@hp/shared` 0.3.0:
  see `apps/loft/CHANGELOG.md`. It is wired into `deploy.yml`, `pr-checks.yml`,
  and the portal (tile, legal pages, and credits).
- Shed has a daily water counter (#84): see `apps/shed/CHANGELOG.md`.
- Shed lets you edit a logged food (#84, #45): see `apps/shed/CHANGELOG.md`.

### Changed

- Couch's TMDB credit uses the official API Terms sentence, the Upcoming
  collector file carries a TVmaze CC BY-SA attribution field, NOTICE drops
  the stale "Loft not used" note and records that TVmaze does not name a
  CC BY-SA version, and the portal legal pages name Loft's storage keys
  and cover hosts.
- Docs list only the live apps (portal, Couch, Shed, Wad, and Loft). Mentions
  of planned or unbuilt apps, including Tencryption and an Android app
  milestone, are removed from the README and AGENTS.md.
- Shed's Plan tab is forward-only, and History asks "Did you eat these?" about
  the last planned day (#46): see `apps/shed/CHANGELOG.md`.
- Shed's Today tab is now History, with a week strip and a date jump back to
  the first logged day (#46): see `apps/shed/CHANGELOG.md`.
- Shed's camera frame is bigger, and the saved photo keeps a small margin
  around it (#84, #39): see `apps/shed/CHANGELOG.md`.
- Shed is moved onto `@hp/shared` 0.3.0 and the app template (#84, #75): see
  `apps/shed/CHANGELOG.md`. It gets a Help sheet, the shared backup format, and
  a first-use legal notice.
- Couch is moved onto `@hp/shared` 0.3.0 and the app template (#86, #73): see
  `apps/couch/CHANGELOG.md`. It gets the shared menu, Help (`HELP.md`), About,
  backup format, reset, and a first-use legal notice. Its build output is now
  `dist/`, so `deploy.yml` copies from there. No relay change.

## [batch-2026-12-02] - 2026-12-02

Wad is rebuilt on the shared package and the app template, and the repo's
roles and checks are updated.

### Changed

- Wad is rebuilt on `@hp/shared` and the app template (#58, #74): see
  `apps/wad/CHANGELOG.md`. The deploy and PR-check workflows now run Wad's
  tests, and the README, bot guide, NOTICE, and portal text match the new Wad.
- Roles are no longer tied to apps. AGENTS.md now has hard limits versus
  defaults, a Roles section (builder, team lead, auditor), a "What audits
  check" list, and the approval rules. The auditor's playbook is new in
  `docs/auditor.md`. The auditor reviews every PR and merges the ones Kale
  approves, runs CI and publishing, and handles audits. `docs/team-lead.md`
  now covers building, coordination, the portal, and the relay. The nightly
  issue roll-up is removed. Bots keep each issue body current as they go.
- Bot labels mean "assigned to", and `needs-decision`, `blocked`, and `audit`
  labels are defined. `ready` now means an issue is refined and work can start,
  not that Kale approved a merge. Any free bot may claim an unassigned `ready`
  issue by adding its bot label.
- The "PR checks" workflow now also runs on every push to `next`, one run per
  commit, so the combined result of merged PRs is tested (#71). The auditor can
  use a green run on the exact commit instead of a manual rebuild before a
  publish.
- Docs and workflow tidy-up from the 2026-12-01 audit (#76): CONTRIBUTING no
  longer points to a `next` preview that does not exist and now says the
  auditor reviews every PR, the PR template's preview hint matches, and
  `shared.yml` has a concurrency group like `pr-checks.yml`. The docs no longer
  name Grok Bot as the only reviewer of the auditor's own PRs: any other bot,
  or Kale, can review and merge them.

### Added

- Task issue template, and "Done when" and "Open questions" in the feature
  template.
- A relay line in the pull request template, and a "Changing the relay"
  section in the relay README.
- Shared 0.3.0 builds each app's Help from a `HELP.md` (`helpMd` plugin,
  #72). `templates/app` uses it, and the pull request template asks for
  `HELP.md` to be updated when user-facing behavior changes.

## [batch-2026-11-30] - 2026-11-30

First tagged release batch.

### Added

- MIT `LICENSE`, `NOTICE` (third-party attribution audit), `CONTRIBUTING.md`,
  and `CODE_OF_CONDUCT.md` (Contributor Covenant 2.1).
- GitHub pull request and issue templates.
- Portal Terms of Use, Privacy Policy, and Data Collection pages, linked from
  the portal footer and each app's About menu, plus a first-visit notice on
  the portal only (#47).
- SemVer, changelog, and frozen snapshots for `@hp/shared` 0.1.0 and 0.2.0,
  with each app pinning a `file:` dependency. Live apps stay on 0.1.0.
- Empty app template at `templates/app` (#56).
- PR checks on every pull request into `next` (#34 item 1).
- `SECURITY.md`, pinned GitHub Actions, tighter workflow permissions, and
  private vulnerability reporting (#36).
- A release-batch integrity rule in AGENTS.md and the team-lead playbook (#35).
- Prok Cop listed as an owner in AGENTS.md (#63, #65).

### Changed

- Shed Plan day summary is one compact expandable line; the Left/Over calorie
  number is gone (#43).
- The whole Couch Upcoming card opens the title info; article and action
  buttons still work on their own (#51).

### Fixed

- Shed Reset app data dialog shows Reset before Cancel, with focus still on
  Cancel (#38).
- The daily collector deploy now publishes the commit it just pushed, and
  TVmaze lookups stop after repeated network failures (#33).
