# Changelog

All notable changes to the Horse Pocket repository are documented here.
Per-app notes live in each app's own `CHANGELOG.md`.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/)
per app. The shared library is tagged `shared-vX.Y.Z`. Published site batches are also tagged `batch-YYYY-MM-DD` (#34).

## [Unreleased]

## [batch-2027-01-02] - 2027-01-02

Couch 0.12.11, Shed 0.19.0. Shed redesign: custom journal types with reorderable fields and sections, simpler Today, History and Profile screens. Couch filter menu now comes from shared components.

- Shared 0.34.1: `PlatformFilterMenu` moved from Couch so Couch and Shed can share it.

## [batch-2027-01-01d] - 2027-01-01

Wad 0.8.1. Wad: account statement import leaves out deposits; income and taxes come from a pay stub

## [batch-2027-01-01c] - 2027-01-01

Portal 0.12.6, Couch 0.12.10, Shed 0.18.4, Loft 0.11.6. Every app now has lint, and CI runs fewer duplicate builds: the relay deploys with the apps under one approval, and only apps that changed deploy.

### Changed

- The relay deploys first in the same **Deploy to Cloudflare Pages** run as the apps and the portal, under one approval; `deploy-relay.yml` and the release script's relay blocker are removed, and relay-only batches can be prepared.
- PR checks and shared checks run only on pull requests into `next`. The release script confirms each change since `main` against the green pull request run that tested it.
- Deploys include only apps, the portal or the relay whose own files changed. A manual **Redeploy every app and the portal** option redeploys every app and the portal.
- An app's `README.md` and `CHANGELOG.md` no longer trigger PR checks, version bumps, deploys or tags. Changes under `scripts/` run only the script tests in PR checks.
- PR checks build apps with `HP_SUBDOMAIN=1`, run the portal tests, and run `npm run lint` for apps that have a lint script.
- Added ESLint to Couch, Loft, Shed, the portal, and the Couch relay, so every app has a working `npm run lint`. Lint errors were fixed without changing behavior.

## [batch-2027-01-01b] - 2027-01-01

Couch 0.12.9, Loft 0.11.5. Couch and Loft now load their daily lists from the relay instead of bundled files, and a daily workflow refreshes those lists without commits or deploys.

### Changed

- Couch and Loft fetch their daily lists from the relay at runtime instead of bundling them (#228). `.github/workflows/refresh-daily-lists.yml` (**Refresh daily lists**) uploads fresh lists to Cloudflare KV without committing to the repo or triggering deploys. No relay deploy is needed.


## [batch-2027-01-01] - 2027-01-01

Portal 0.12.5. The portal moves to Cloudflare Pages, and the old paths redirect to each app's own subdomain. The relay gains daily list routes, and the bridge pages and GitHub Pages deploy are retired.

### Added

- **Relay daily lists and CI deploy (#228):** The relay serves Couch's upcoming TV releases and Loft's book lists from Workers KV at `/data/couch/upcoming-releases.json` and `/data/loft/open-library-lists.json`, and deploys from `main` through `deploy-relay.yml` after approval.

### Changed

- Hosting moves fully to Cloudflare Pages (#228). The portal is deployed to the `hp-portal` Pages project for `horsepocket.com`, every Portal tile links straight to its app's subdomain, and the old `horsepocket.com/<app>/` paths redirect (301) to `https://<app>.horsepocket.com/`. The temporary migration bridge pages, the `/migrate/` receiver on each subdomain, and the GitHub Pages deploy (`deploy.yml`) are removed. `tag-release.yml` now runs after "Deploy to Cloudflare Pages". The domain cutover itself happens separately, after approval.
- **Portal tile and test-only changes:** Changing an app's `portal.json` counts only as a change to the portal for releases and deploys, so the app itself gets no version bump or service worker cache warning. PR checks still build and test that app. Test-only files don't count as a release or deploy change for any app.

## [batch-2026-12-30b] - 2026-12-30

Jockey 0.8.0. Welding Setup calculator and reference charts for rods and wires, shielding gases, aluminum fillers, and TIG tungsten.

## [batch-2026-12-30] - 2026-12-30

Portal 0.12.4, Jockey 0.7.0. Unit converter, graphing, date and time, coordinate converter with a map, percent, voltage drop, and shop charts in Jockey, an updated disclaimer in the Terms of Use, and dependency updates.

## [batch-2026-12-29] - 2026-12-29

Vibeco 2.2.0. All currencies in the top bar, collect controls in the Portal, a Shop badge for unclaimed Easter eggs, no AI Chat popup, and a Token bug fix.

## [batch-2026-12-28b] - 2026-12-28

Vibeco 2.1.0. VibeCo Dev 2.1.0: game-wide themes, app colors, new Star Shop prices, slideshow tutorial, restored features, and fixes

## [batch-2026-12-28] - 2026-12-28

Portal 0.12.3, Jockey 0.6.1, Handkerchief 0.2.2, Vibeco 2.0.0. VibeCo Dev 2.0 rewrites the studio around a six-stage production chain. VibeCo Dev, Jockey, and Handkerchief now open directly on their subdomains from the Portal.

- VibeCo Dev 2.0: six-stage pipeline rewrite with Tokens from Portal apps, Stars-only Store, Inbox buyout offers, and three save slots.

## [batch-2026-12-27f] - 2026-12-27

Vibeco 0.3.5. VibeCo Dev 0.3.4–0.3.5: pipeline cycles rework, free second slot, 0.3.2/0.3.3 save fix, Cash-In HUD stays visible

## [batch-2026-12-27e] - 2026-12-27

Vibeco 0.3.3. VibeCo 0.3.3: pacing balance, parallel CI stages, Share bugs, Ratings and Embeds, and usage-limit wording

## [batch-2026-12-27d] - 2026-12-27

Vibeco 0.3.2. VibeCo 0.3.2 includes the Upgrades scroll fix, chat replies, ENTER hold, bot deselect, chat keeping only visible lines, equal genre income with ticker moves and a daily viral hour, smoother stage bars, HUD full numbers, a one-tap-per-stage tutorial first app, and strict ×N buy multipliers (×1/×2/×5/×10/×100/MAX).

## [batch-2026-12-27c] - 2026-12-27

Vibeco 0.3.1. VibeCo Dev 0.3.1: Acquisition offer waits for all 12 apps on '98 or later; Request Offer waits 2 to 48 hours

## [batch-2026-12-27b] - 2026-12-27

Vibeco 0.3.0. VibeCo Dev 0.3.0: ramping pipeline, daily Token reset, QoL unlocks, HUD shortcuts

## [batch-2026-12-27] - 2026-12-27

Vibeco 0.2.0. VibeCo Dev playtest polish: cascading pipeline, pacing rebalance, Token Value ticker, Agent Skill picker & AI Chat badges (#500)

## [batch-2026-12-26d] - 2026-12-26

Vibeco 0.1.0. New game: VibeCo Dev (AI dev-studio incremental game, #498/#499)

### Added

- VibeCo Dev (`apps/vibeco`), an idle studio game (#498).

## [batch-2026-12-26c] - 2026-12-26

Sift 0.3.1, Founding 0.1.5. Expand Sift Daily Bread to 369 verses and Founding daily passages to 374 entries with coprime-stride rotation

## [batch-2026-12-26b] - 2026-12-26

Wad 0.8.0, Jockey 0.6.0. Wad Loan & debt payoff calculator and Jockey Finance calculators and reference chart

## [batch-2026-12-26] - 2026-12-26

Jockey 0.5.0. Jockey: Ohm's Law & Power and Travel/Data Speed calculators and reference charts

## [batch-2026-12-25c] - 2026-12-25

Handkerchief 0.2.1. Handkerchief wall clamping, back-wall depth ordering, tight transparent rug/wall-art bounds, and Studio Block Builder label cleanup.

## [batch-2026-12-25b] - 2026-12-25

Sift 0.3.0, Jockey 0.4.0, Handkerchief 0.2.0. Handkerchief polish (3D Block Builder, layering, start screen, delete/tap fixes), Sift tappable Read names (#486), and Jockey base conversion calculator and chart (#487).

## [batch-2026-12-25] - 2026-12-25

Handkerchief 0.1.0. Add Handkerchief isometric room designer and prop/pattern creator (#485)

## [batch-2026-12-24g] - 2026-12-24

Portal 0.12.2, Jockey 0.3.0. Portal header coin icon & tap-to-flip Easter egg (#481); Jockey MOD/COD & Link Ratios calculator and SATCOM reference chart (#482)

## [batch-2026-12-24f] - 2026-12-24

Portal 0.12.1, Couch 0.12.8, Wad 0.7.10, Shed 0.18.3, Loft 0.11.4, Turn 0.8.1, Stall 0.6.3, Bleat 0.2.12, Leaf 0.2.2, Pffft 0.2.2, Tencryption 0.3.1, Sift 0.2.8, Stable 0.2.10, Founding 0.1.4, Jockey 0.2.0. Jockey calculator reset button, refined rounded-squircle metallic app icons, Stable Oxblood & Brushed Steel palette and deeper swatches, icon-matched accents for six apps, unified header icons, and menu-opened list views that keep the app header and bottom tabs visible

### Changed

- Stable uses oxblood and brushed steel colors with deeper person and tag colors. Stall, Loft, Turn, Wad, Sift, and Couch use accents that match their icons. Couch and Shed show their app icon from `favicon.svg` in the header and side menu.
- Shared 0.34.0: menu-opened list and manager views keep the app header, side menu button, and tabs visible (Jockey calculator lists, Couch and Loft lists, Bleat and Stable tags, Shed Meals and Saved foods, Pffft! Levels and Creations).

- Refined app icons for Bleat, Couch, Founding, Leaf, Loft, Pffft!, the Portal, Shed, Sift, Stable, Stall, Tencryption, Turn and Wad, in Jockey's rounded squircle style with dark gradient backgrounds and metallic depth. Stable gets a new horseshoe icon and Stall a new icon. Pffft! keeps its glossy balloon animal on the new shape and background. PNG icons are regenerated from each app's `favicon.svg`. Jockey is unchanged.

## [batch-2026-12-24e] - 2026-12-24

Jockey 0.1.0. Add Jockey v1 modular calculator and quick-reference web app

- Jockey 0.1.0: new app at `jockey.horsepocket.com` with calculators (math, area, volume, look angles, link budget, RF power, subnets) and quick reference charts, all on the device.

## [batch-2026-12-24d] - 2026-12-24

Stall 0.6.2. Stall 0.6.2: fix Edit and Copy opening behind the event details card

## [batch-2026-12-24c] - 2026-12-24

Couch 0.12.7, Shed 0.18.2, Loft 0.11.3, Turn 0.8.0, Leaf 0.2.1. split Share and Save file actions in shared lists, Shed and Leaf; Leaf card menus; Turn d100 Slot mode and sticky default-on vibration

## [batch-2026-12-24b] - 2026-12-24

Stall 0.6.1. direct Share and separate Save file actions, removing inline share panel

## [batch-2026-12-24] - 2026-12-24

Stall 0.6.0. Stall 0.6.0: event details view, single/multi-select sharing, additive .json/.ics import

## [batch-2026-12-23o] - 2026-12-23

Pffft 0.2.1. Pffft! 0.2.1: tappable popping balloons on the start screen

## [batch-2026-12-23n] - 2026-12-23

Pffft 0.2.0. Pffft! 0.2.0: start screen, looped balloon animation, amusement-park 8-bit music, sound effects, and separate Music/SFX options

## [batch-2026-12-23m] - 2026-12-23

Tencryption 0.3.0. Tencryption 0.3.0: start screen, looped cipher animation, moody 8-bit music, and separate Music/SFX options

## [batch-2026-12-23l] - 2026-12-23

Turn 0.7.9. Turn 0.7.9: tumble d100 tens and ones d10s independently

## [batch-2026-12-23k] - 2026-12-23

Leaf 0.2.0. Leaf 0.2.0: bank sharing and duplicate-safe bank import

## [batch-2026-12-23j] - 2026-12-23

Couch 0.12.6, Wad 0.7.9, Shed 0.18.1, Loft 0.11.2, Turn 0.7.8, Stall 0.5.10, Bleat 0.2.11, Leaf 0.1.9, Pffft 0.1.8, Sift 0.2.7, Stable 0.2.9, Founding 0.1.3. Remove Achievements top intro blurb in @hp/shared 0.33.1 and bump 12 web apps

## [batch-2026-12-23i] - 2026-12-23

Shed 0.18.0. Shed 0.18.0: remove Add food meal chips, add multi-select Add food inside meal view, add Meals/Foods switcher in Plan picker (PR #465)

## [batch-2026-12-23h] - 2026-12-23

Couch 0.12.5, Shed 0.17.2, Loft 0.11.1, Bleat 0.2.10, Stable 0.2.8. Shared list picker stacking fix and full-screen Tags manager

## [batch-2026-12-23g] - 2026-12-23

Shed 0.17.1. Shed 0.17.1 UI polish fixes

## [batch-2026-12-23f] - 2026-12-23

Shed 0.17.0, Loft 0.11.0, Stable 0.2.7. Loft 0.11.0 multi-list UX, Shed 0.17.0 Saved foods & Meals + food details card, Stable 0.2.7 on @hp/shared 0.32.0, and subdomain bridge updates (#444)

## [batch-2026-12-23e] - 2026-12-23

Couch 0.12.4. Fixes title card header action alignment and Alerts toolbar overlap (#459).

## [batch-2026-12-23d] - 2026-12-23

Couch 0.12.3. Turns Lists rows into tappable items with an ellipsis menu and full-screen list view, and adds multi-select to Discover and list detail view (#458).

## [batch-2026-12-23c] - 2026-12-23

Couch 0.12.2. Puts the ellipsis menu on every title across Couch tabs, moves the title card actions into the header, and removes the Watchlist tab count badge (#457).

## [batch-2026-12-23b] - 2026-12-23

Couch 0.12.1. Polishes custom watchlists with @hp/shared 0.31.0 (full-screen Lists, list dropdown, row and title card menus, file share fix), and Cloudflare Pages deploys only the apps that changed (#455, #456).

## [batch-2026-12-23] - 2026-12-23

Couch 0.12.0. Custom watchlists in Couch, with @hp/shared 0.30.0 list primitives, and dependency updates.

## [batch-2026-12-22k] - 2026-12-22

Update the repo docs for the app subdomains and Cloudflare Pages hosting, and update Wad's es-toolkit to 1.54.0 (#443).

## [batch-2026-12-22j] - 2026-12-22

Couch 0.11.6, Wad 0.7.8, Shed 0.16.11, Loft 0.10.8, Turn 0.7.7, Stall 0.5.9, Bleat 0.2.9, Leaf 0.1.8, Tencryption 0.2.7. Replace GitHub Pages paths for the other 11 apps with one-time bridge pages, show Copy link in installed apps, and use hp-<app>-YYYY-MM-DD.json backup file names

### Changed

- Cloudflare Pages subdomain move, stage 2 (#228): `horsepocket.com/<app>/` becomes a one-time bridge page for the other 11 apps (Bleat, Couch, Leaf, Loft, Pffft!, Shed, Sift, Stable, Stall, Tencryption, and Wad), as for Founding and Turn. Each bridge brings on-device save data to `<app>.horsepocket.com`, with a tap fallback and an Export that writes a backup that app's Import reads. Old data is never deleted, and the portal tiles are unchanged.
- Bridge pages opened in an installed app show **Copy link** (copies `<app>.horsepocket.com`) instead of **Open <App>**, with a message to open the new address in the browser, install the app again, then remove the old one. Browsers keep **Open <App>**.
- Backup file names are now `hp-<app>-YYYY-MM-DD.json` (or `hp-<app>-YYYY-MM-DD.encrypted.json`) instead of `horse-pocket-backup-<app>-...`, with `@hp/shared` 0.29.2 in all 13 apps.

## [batch-2026-12-22i] - 2026-12-22

Couch 0.11.5, Wad 0.7.7, Shed 0.16.10, Loft 0.10.7, Stall 0.5.8, Bleat 0.2.8, Leaf 0.1.7, Pffft 0.1.7, Tencryption 0.2.6, Sift 0.2.6, Stable 0.2.6. Cloudflare Pages subdomain builds and deploy wiring for the other 11 apps (Stage 1).

### Added

- Cloudflare Pages subdomain builds for the other 11 apps (#228, stage 1): Bleat, Couch, Leaf, Loft, Pffft!, Shed, Sift, Stable, Stall, Tencryption, and Wad build for `<app>.horsepocket.com` with `HP_SUBDOMAIN=1`, and `deploy-cloudflare-pages.yml` deploys all 13 apps after approval. Their GitHub Pages paths are unchanged. Couch's custom service worker is rewritten for the subdomain build, and the relay allows the Couch, Shed, and Loft subdomains (needs a relay deploy). See `docs/cloudflare-pages.md`.

## [batch-2026-12-22h] - 2026-12-22

Replace GitHub Pages /founding/ and /turn/ with one-time on-device migration bridge pages and update /migrate wording

### Changed

- Cloudflare Pages subdomain pilot, stage 2 (#228): `horsepocket.com/founding/` and `/turn/` become a one-time bridge page that brings on-device save data to `founding.horsepocket.com` and `turn.horsepocket.com`, with a tap fallback and Export. Old data is never deleted. The `/migrate` page has new wording.

## [batch-2026-12-22g] - 2026-12-22

Turn 0.7.6, Founding 0.1.2. Add Cloudflare Pages subdomain build support, /migrate receiver, and main-only deploy workflow for Founding and Turn

### Added

- Cloudflare Pages subdomain pilot for Founding and Turn, stage 1 (#228): `HP_SUBDOMAIN=1` builds each app for `founding.horsepocket.com` and `turn.horsepocket.com` with a `/migrate` receiver for moving saved data, and `deploy-cloudflare-pages.yml` deploys them after approval. The apps at `horsepocket.com/founding/` and `/turn/` are unchanged.

## [batch-2026-12-22f] - 2026-12-22

Bleat 0.2.7, Couch 0.11.4, Loft 0.10.6, Shed 0.16.9, Stall 0.5.7, Turn 0.7.5, Wad 0.7.6. Restore Couch and Loft service workers, fix repo docs and cohesion audit findings, prune unused shared snapshots, and add Copilot instructions and agent skills

### Added

- `.github/copilot-instructions.md` and Agent Skills in `.github/skills/` (new app, PR review and audit, release batch, PWA icons and cache), linked from `AGENTS.md`.

### Fixed

- Couch's and Loft's service workers were cut off mid-file and could not install; both are restored.
- Contributor, bot, and app docs and `NOTICE` brought in line with the current paths, apps, and workflow.
- Removed code and CSS in Bleat, Couch, Shed, Stall, Turn, and Wad that duplicated `@hp/shared`.
- Restored older changelog history that had been cut off in the root, Bleat, Couch, Loft, Shed, and Stall changelogs.
- Removed 22 old `@hp/shared` snapshots (imports of them now use 0.29.1), and brought `templates/app` in line with shared 0.29.1.


## [batch-2026-12-22e] - 2026-12-22

Founding 0.1.1. Founding's app icon now uses the shared Horse Pocket clipped-corner frame and border.

## [batch-2026-12-22d] - 2026-12-22

Founding 0.1.0. Founding's first version is an offline reader, laid out like Sift, for the Declaration of Independence, the Constitution and Amendments, the Articles of Confederation, the Federalist and Anti-Federalist papers, other early texts, and the Code of Conduct, with a daily passage, search, highlights, bookmarks, notes, a timeline and a Founders directory.

## [batch-2026-12-22c] - 2026-12-22

Stable 0.2.5. Stable's contact import reads titles and ranks into Title, from .vcf name prefixes or TITLE and from a title or rank at the start of a name.

## [batch-2026-12-22b] - 2026-12-22

Stable 0.2.4. Import contacts in Stable's mini add card now opens a second step inside the same card, with From phone and Choose file, and Back returns to the first step.

## [batch-2026-12-22] - 2026-12-22

Stable 0.2.3. Stable adds inline relationship suggestions, a Title dropdown, a pinned name with an edit button in Edit person, looser contact import, and a mini add card for adding or importing people.

## [batch-2026-12-21h] - 2026-12-21

Couch 0.11.3, Wad 0.7.5, Shed 0.16.8, Loft 0.10.5, Turn 0.7.4, Stall 0.5.6, Bleat 0.2.6, Leaf 0.1.6, Pffft 0.1.6, Tencryption 0.2.5, Sift 0.2.5, Stable 0.2.2. All 12 apps on shared 0.29.1. The side menu Reset confirm bar uses the shared short text "All your data will be cleared. Are you sure?"

## [batch-2026-12-21g] - 2026-12-21

Stable 0.2.1. Stable's Connections graph fills the screen, with floating tag filters, zoom and link controls.

## [batch-2026-12-21f] - 2026-12-21

Bleat 0.2.5, Stable 0.2.0. Shared 0.29.0 adds the shared item manager for tags, custom fields and custom dates. Bleat uses it for Tags, and Stable gains managed tags, custom fields and dates, a full-screen Edit person, Me in the Connections graph, merge-adding .vcf re-imports, and a wrought-iron arch icon.

## [batch-2026-12-21e] - 2026-12-21

Stable 0.1.0. Adds Stable, a new on-device people and relationships app.

## [batch-2026-12-21d] - 2026-12-21

Couch 0.11.2, Wad 0.7.4, Shed 0.16.7, Loft 0.10.4, Turn 0.7.3, Stall 0.5.5, Bleat 0.2.4, Leaf 0.1.5, Pffft 0.1.5, Tencryption 0.2.4, Sift 0.2.4. Shared 0.28.0 adds the shared app header, Undo toasts with a countdown bar, and the toast-style confirm bar, and all 11 apps move onto it.

## [batch-2026-12-21c] - 2026-12-21

Leaf 0.1.4, Sift 0.2.3. Sift and Leaf hide the header divider above their header search bars on every tab.

## [batch-2026-12-21b] - 2026-12-21

Shed 0.16.6, Stall 0.5.4, Sift 0.2.2. Sift Timeline uses the shared header search bar, Stall event color is a compact picker like Bleat's tag color picker, and Shed's + > Journal keeps the journal type choice in the short popup card before opening the entry form full-screen.

## [batch-2026-12-21] - 2026-12-21

Couch 0.11.1, Wad 0.7.3, Shed 0.16.5, Loft 0.10.3, Turn 0.7.2, Stall 0.5.3, Bleat 0.2.3, Leaf 0.1.3, Pffft 0.1.4, Tencryption 0.2.3, Sift 0.2.1. All 11 apps move to shared 0.27.0, with pinned popup and full-screen controls, Back closing open views, and background scroll locked behind them. Bleat notes lock the page behind them and pin Close, and Couch reads TVmaze summaries without stripping HTML with a regular expression.

## [batch-2026-12-20h] - 2026-12-20

Sift 0.2.0. Daily Bread ends with a small Lord's Prayer reference (Matthew 6:9–13) in the selected translation, and tapping its reference opens Matthew 6:9 in Read.

## [batch-2026-12-20g] - 2026-12-20

Sift 0.1.1. Sift keeps your Continue reading spot when you jump to a chapter elsewhere, and the reader's top bar and a slim previous/next bar at the bottom stay pinned while you read.

## [batch-2026-12-20f] - 2026-12-20

Portal 0.12.0, Sift 0.1.0. Sift, the new offline Bible study app, joins Horse Pocket with its half loaf and half fish icon and a Portal tile.

- **Sift (#386):** New app: Sift, an offline Bible study app at `/sift/` with the full WEB and KJV texts, Daily Bread, reading progress, highlights, bookmarks, notes, search and a Timeline of events and lineage, plus a Portal tile. Shared 0.26.0 adds `CheckMarkerButton`, `BookmarkMarkerButton` and `HeaderIconButton`.

## [batch-2026-12-20e] - 2026-12-20

Tencryption 0.2.2. Play again restarts any cracked file, bonus file or daily from its solved card, and Clear all removes every letter entered on substitution and frequency puzzles.

## [batch-2026-12-20d] - 2026-12-20

Tencryption 0.2.1. Tencryption's Vigenère wheels are a single row of compact dials, and each wheel up to 7 has its own color.

## [batch-2026-12-20c] - 2026-12-20

Turn 0.7.1, Tencryption 0.2.0. Turn's Yacht mode no longer rolls when all five dice are held, and an End turn button starts a new turn. Tencryption moves to the next unsolved letter in message order, adds a collapsible Toolbox with a Key length tool, and adds Files 5–10, the title reveal, and Hashing and Steganography bonus files.

## [batch-2026-12-20b] - 2026-12-20

Tencryption 0.1.1. Tencryption's letter picker on substitution files is pinned compactly at the bottom of the screen, and flaky CI tests in Couch, Shed, Loft, Turn and shared are fixed (test-only, no app changes).

## [batch-2026-12-20] - 2026-12-20

Portal 0.11.0, Couch 0.11.0, Tencryption 0.1.0. Couch Upcoming gets an All / Shows / Movies filter, and Tencryption 0.1.0 joins Horse Pocket with a Portal tile.

## [batch-2026-12-19g] - 2026-12-19

Pffft 0.1.3. Pffft! twist snap near ends and other twists, longer balloons that bend on the right wall through wall and bend physics, and a pump step of about twice the smallest bubble.

## [batch-2026-12-19f] - 2026-12-19

Pffft 0.1.2. Pffft! Challenge mode fix: the Check button no longer sits under the Clear balloons button.

## [batch-2026-12-19e] - 2026-12-19

Pffft 0.1.1. Pffft! physics and controls follow-up: join pops fixed, minimum-segment twist rule, self-joins, stiffer balloons with drag inertia, Clear balloons button and slide-out air pump.

## [batch-2026-12-19d] - 2026-12-19

Portal 0.10.0, Pffft 0.1.0. Adds Pffft!, a balloon-twisting game, with its Portal tile.

## [batch-2026-12-19c] - 2026-12-19

Couch 0.10.2, Wad 0.7.2, Shed 0.16.4, Loft 0.10.2, Turn 0.7.0, Stall 0.5.2, Bleat 0.2.2, Leaf 0.1.2. Adds Turn's d6 Yacht mode with 5 d6, tap-to-hold dice and 3-roll turns, Couch's upcoming US theatrical movies from TMDB on the Upcoming tab, and the Backup Share chooser with a red Unencrypted label in @hp/shared 0.25.2.

### Added
- **Backup Share chooser:** `@hp/shared` 0.25.2 lets Export in the menu offer **Save file** or **Share** on devices that can share files (#54). Every app on `@hp/shared` and `templates/app` now pins 0.25.2.

## [batch-2026-12-19b] - 2026-12-19

Couch 0.10.1, Wad 0.7.1, Shed 0.16.3, Loft 0.10.1, Turn 0.6.1, Stall 0.5.1, Bleat 0.2.1, Leaf 0.1.1. Adds Leaf flashcard, question editor and auto-quiz polish and the Banks tab + chooser, Loft's Readlist-only Add button, followed-only author search and author books sheet, Turn's d2 horse coin faces and vertical flip, Wad's shared + button with add or import, and the pinned Alerts sheet header and Close button in @hp/shared 0.25.1.

### Changed
- **Alerts sheet pinned layout:** `@hp/shared` 0.25.1 keeps the Alerts sheet's title and toolbar pinned at the top and **Close** pinned at the bottom, so only the alerts list scrolls. Every app on `@hp/shared` and `templates/app` now pins 0.25.1.

## [batch-2026-12-19] - 2026-12-19

Portal 0.9.0, Couch 0.10.0, Wad 0.7.0, Shed 0.16.2, Loft 0.10.0, Turn 0.6.0, Stall 0.5.0, Bleat 0.2.0, Leaf 0.1.0. Adds the Leaf study and flashcard app, Bleat in-form dictation and Markdown checklists, Wad AI-JSON statement and pay-stub import, Couch and Loft random picks and relay routing, Portal layout editing and legal pages, Turn d2 Heads/Tails, Stall and Bleat achievements, cross-tab storage safety improvements, and standardized Import/Export button labels.

### Changed
- **Import/Export button labels:** `@hp/shared` 0.25.0 renames the menu backup buttons to **Export** (`FileDown`) and **Import** (`FileUp`). Every app on `@hp/shared` and `templates/app` now pins 0.25.0. Wad's Import sheet file button now reads **Import**. JSON is still named as the format in Help and the AI instructions. `docs/ux-patterns.md` notes the guideline.

### Added
- **Wad AI-JSON import (#59):** Wad's menu gets an **Import** entry for account statements and pay stubs. **Copy AI instructions** copies a prompt that asks an AI to turn the document into Wad's versioned JSON format (`wad-import`, version 1) and to strip personal details such as names and account numbers. The returned JSON can be pasted or imported as a `.json` file; Wad checks it (2 MB cap, unsafe keys refused, rows rebuilt from known fields) and shows a review list grouped by Income, Taxes and Expenses. Rows matching an existing entry by name offer Skip, Update existing, or Add as new, starting on Skip. Importing is additive and happens only when confirmed.
- **Bleat Markdown and checklists (#336):** Bleat notes can use Markdown (bold, italic, strikethrough, inline code, code blocks, headings, bulleted and numbered lists, checklists), stored as plain text and shown formatted when reading a note. Tapping a note now opens it for reading, with Edit to change it. Checklist boxes can be tapped while reading and save in place; checked items are dimmed and struck through. The note form has a slim formatting bar under the note (Checklist, Bullet list, Numbered list, Bold, Indent, Outdent, Code) that sits just above the on-screen keyboard while it's open. Enter on a list or checklist line starts the next item, and Enter on an empty item ends the list.
- **Bleat in-form dictation (#329):** The microphone in Bleat's Add/Edit Note dictates straight into the note field instead of closing the form and switching to the Voice tab. It shows a compact progress ring while the speech model downloads or gets ready, turns into a stop button with the mic-level glow while listening, and shows a short message if the microphone or model fails. Save while listening finishes transcribing first, so the last words are kept; Cancel or Delete stops at once. The live-listening state moved from `VoiceView` into a Bleat hook, `src/speech/useLiveListening.ts`, shared by the Voice tab and the note form.
- **Couch and Loft random pick (#157):** Couch's Watch Next and Loft's Read Next panels each get a small die button beside the heading, shown only while the panel is open and its suggestions have loaded. It opens one loaded suggestion at random in that app's existing title or book card, can be tapped again, and makes no relay calls. Uses `DieIcon` and `randomIndex` from `@hp/shared`.
- **Stall achievements (#327):** Stall gets seven local, one-time achievements from the shared achievements module (On the Docket, Like Clockwork, All Day Long, Double Take, Pencil It In, Heads Up, Track Down), with the locked menu entry, quiet toast and toast setting. The `stall_data` database moves to version 5 for the shared `achievements` store. Achievements aren't in backups, and Reset clears them.
- **Bleat achievements (#327):** Bleat gets eight local, one-time achievements from the shared achievements module (Jotted Down, First Words, Keep Talking, Tape Deck, Tagged, Tag Manager, Word Search, Narrowed Down), with the locked menu entry, quiet toast and toast setting. The `bleat_data` database moves to version 2 for the shared `achievements` store. Achievements aren't in backups, and Reset clears them.
- **Wad Plan (#339):** Each Plan calculator has a trash icon at the top right of its title row that clears only that calculator. Investment Return gains an Annual inflation input; above 0%, its chart and figures are inflation-adjusted (each monthly contribution adjusted for when it was made) and the dollar axis reads "Inflation-adjusted". A quiet shaded band behind the value line shows the value at annual returns 2 percentage points below and above the entered rate. Older saves and backups load with inflation at 0%.

### Changed
- **Relay lookups for Open Library and TVmaze (#259):** The relay (`apps/couch-relay`) gains keyless, allowlisted `/openlibrary/...` and `/tvmaze/...` routes with the same Origin check, CORS, rate limit, edge caching and generic errors as TMDB and USDA. Loft sends its Open Library JSON lookups, and Couch its TVmaze JSON lookups, through `relay.horsepocket.com`; cover, poster and cast images stay direct. Loft's and Couch's CSP `connect-src` now allow only the relay. The relay needs a deploy before these app changes are published.
- **Help: no Achievements lines (#327):** Removed the Achievements entries from Help in Couch, Loft, Shed, Turn and Wad, so achievements stay a surprise behind the locked menu entry. Stall and Bleat Help never shipped one.
- **Turn d2 Heads/Tails (#338):** The single d2 roll screen has a Heads/Tails switch beside Stats that shows Heads for 1 and Tails for 2 on the coin, in the d2 stats line, and in the screen-reader result. It starts off each time the screen opens and isn't saved; group rolls and the Tabletop cards stay numeric.
- **Loft camera-only barcode scan (#346):** Moved Shed's live camera-availability hook (`useCameraAccess`) into `@hp/shared` 0.24.0, which Shed and Loft both import. Loft dropped its photo picker and camera-app fallback, and its Scan barcode button is now an icon-only button beside the ISBN, hidden when no live camera is available, matching Shed.
- **Shared legal links (#261):** `@hp/shared` 0.24.0 removes the retired Data Collection page from the About legal links. Every app on `@hp/shared` and `templates/app` now pins 0.24.0.
- **Portal legal docs & customization (#261, #333):** Replaced Terms of Use and Privacy Policy with consolidated app- and platform-agnostic wording (dated 19 December 2026) and retired `/data/` from the Portal, FAQ, and README. Switched Portal's default tile order to alphabetical by app name (removing manual `order` numbers from all `portal.json` files and `templates/app`) and added a pencil Edit button above the grid with edit-mode Normal/Compact (icon-only) tile sizes, drag and keyboard reordering, Reset, and a pinned bottom Cancel/Save bar saved locally by app `id`.
- **Portal dynamic tiles (#341):** Each app (Couch, Wad, Shed, Loft, Turn, Stall, Bleat) has a `portal.json` with its tile text and order. The Portal finds every `apps/*/portal.json` and `public/favicon.svg` at build time and bundles the icons as hashed files, replacing the hardcoded app list, copied PNG icons, and pasted inline SVGs. `templates/app` includes a starter `portal.json`. CI treats each app's `portal.json` and `favicon.svg` as Portal inputs, so changing them rebuilds the Portal and updates its deploy cache key.
- **Shared UI & UX alignment (#263, #264, #231):** Upgraded `@hp/shared` to `0.23.0` (with snapshot) adding shared layout/text helpers (`.view`, `.view-title`, `.card`, `.pill-btn`, `.muted`, `.small`, `.visually-hidden`), shared `.sheet-title-row`/`.copy-icon-btn`, pinned bottom form actions (`.hp-form-actions` inside `.modal-sheet`), stacked `.achievement-toast`, and reduced-motion coverage for sheets, drawer, and toasts.
- **Loft:** Updated Readlist/Upcoming search placeholders to `"Search Readlist"` and `"Search upcoming"`, changed Upcoming status line to `"Updated <date>"`, switched Readlist Add to the shared `FloatingAddButton`, pinned `Cancel`/`Add` at the bottom of the Add book sheet, and aligned copy icon buttons and spacing.
- **Couch:** Removed local CSS overrides for sheet z-index, shell/main padding, toast/achievement-toast, button sizing, `.pill-btn`, and `.small` to align with `@hp/shared`.
- **Shed, Stall, Bleat:** Switched form sheet Delete buttons to the shared red trash icon (`TrashDeleteButton`), pinned `Cancel`/`Save` at the bottom of form sheets via `.hp-form-actions`, aligned Shed's `.view-title` to `1.3rem`/`750`, and aligned Stall's row Copy icon button.
- **Turn, Wad, `templates/app`, Docs:** Upgraded Turn, Wad, and `templates/app` to `@hp/shared` `0.23.0`, wired a starter form sheet in `templates/app`, and added `docs/ux-patterns.md` (linked from `AGENTS.md` and `templates/app/TEMPLATE.md`).

### Fixed
- **Couch, Shed and Loft: two open tabs (#152):** Couch's followed leads, Shed's profile, water settings and journal filter, and Loft's view choices are kept as field records instead of one document each (old documents are moved once, checked first). Two tabs changing different values keep both, and a tab reloads when another tab saves.
- **Shed:** Restored Add sheet styles dropped by mistake in #344 (food search row and icon-only buttons, suggestions, food facts, add choices, brand line).
- **Couch:** Restored the styles dropped by mistake in #344 (detail sheet actions, episodes and seasons, Watch Next, Discover rows, More like this, Platforms, and the rest of the file), the same kind of truncation fixed for Shed in #348.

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
