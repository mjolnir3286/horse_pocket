# Changelog

All notable changes to the Horse Pocket repository are documented here.
Per-app notes live in each app's own `CHANGELOG.md`.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/)
per app. The shared library is tagged `shared-vX.Y.Z`. Published site batches are also tagged `batch-YYYY-MM-DD` (#34).

## [Unreleased]

### Added

- `.github/copilot-instructions.md` and Agent Skills in `.github/skills/` (new app, PR review and audit, release batch, PWA icons and cache), linked from `AGENTS.md`.

### Fixed

- Couch's and Loft's service workers were cut off mid-file and could not install; both are restored.
- Contributor, bot, and app docs and `NOTICE` brought in line with the current paths, apps, and workflow.
- Removed code and CSS in Bleat, Couch, Shed, Stall, Turn, and Wad that duplicated `@hp/shared`.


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
