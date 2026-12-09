# Horse Pocket bot guide

This repo is Kale G.'s personal mini-app portal, live at
https://horsepocket.com/. Apps are static and client-side,
with no user accounts. Follow this guide when you work here, and update it
when the patterns change.

## Layout

- `apps/portal/` — hub at `/` (Vite 8). Tiles live in `src/apps.ts`.
- `apps/couch/` — movies and shows PWA at `/couch/` (React 19, Vite 8). Title and credits are in `src/config/site.ts`; Help is `HELP.md`. Built from the app template and now on `@hp/shared` 0.13.0 (#56): the menu (backup with an optional password box), About, Help, legal notice, backup, reset, and install come from the shared package, while the tab bar stays Couch's own so it can show count badges. Couch calls the relay at `https://relay.horsepocket.com` (`src/config/relay.ts`, the CSP in `vite.config.ts`, and `RELAY_HOST` in `public/sw.js` must match; `src/config/relay.test.ts` checks them). Achievements are off (its database stays at version 1; per-app lists come in #125). The daily collector is in `collector/`.
- `apps/wad/` — Wad budget PWA at `/wad/` (React 19, Recharts, Vite 8), built from the app template on `@hp/shared` 0.13.0 (the backup password checkbox; achievements are not wired in, #127). Title and credits are in `src/config/site.ts`; Help is `HELP.md`. Pure logic (`src/lib/`: data model and sanitizer, income/tax/expense math, plan calculators) has unit tests (`npm test`). Saves the budget and plan as one document in its own IndexedDB database (`wad_data`, store `data`); the first start moves any old `wad_data_v1` `localStorage` data across once (#140).
- `apps/shed/` — nutrition label scanner and calorie log PWA at `/shed/` (React 19, Vite 8). Title and credits are in `src/config/site.ts`. Label reading uses Tesseract.js on-device; `scripts/copy-ocr-assets.mjs` (the shared `copyOcrAssets`) copies its worker, WASM cores, and English model into `public/ocr/` (gitignored) on every dev/build, so nothing loads from a CDN. Take photo opens a live camera (the shared `CameraScanner`, wrapped in `src/components/CameraScanner.tsx` with Shed's frame, limits, and hints) with a label-shaped frame and on-device light, glare, movement, and focus hints; it crops to the frame plus a 10% margin before reading (the hint checks use the frame alone) and falls back to the file inputs when there's no camera or access is denied. Tune the hint limits only in `src/config/scanThresholds.ts`. Parser, target math, and Shed's camera values (`src/lib/frameAnalysis.ts`) have unit tests (`npm test`); the frame checks themselves are tested in `packages/shared`. The History tab (formerly Today) shows one day and its week strip at a time and has no limit on how far back it goes; `src/lib/history.ts` indexes the log by date so a long log stays quick. The Plan tab is forward-only (today through 4 weeks ahead); `src/lib/plan.ts` finds the last past planned day, History asks about it (`PlanPrompt.tsx`), and anything unlogged is then removed. Shed is built from the app template on `@hp/shared` 0.8.0: the menu, About, Help (`HELP.md`), legal notice, backup, reset, and install come from the shared package. Shed has four tabs (History, Plan, Journal, Profile) and one floating add button (the shared `FloatingAddButton`) that opens the Add sheet (`AddSheet.tsx`): Food (`AddView.tsx`) or Journal (`JournalAddForm.tsx`). Its position is kept under `shed_add_button_v1` and is not backed up. Each food has one meal tag and one food tag (`src/lib/tags.ts`, guessed from nutrition, stored on the food). The Journal tab (always on, `JournalView.tsx`, `src/lib/journal.ts`, `src/lib/journalView.ts`) has Day, Week, and Month views; medication colors come from a name hash, with no stored state. History search covers every saved and logged food (`src/lib/listSearch.ts`), and Log again (`src/lib/logAgain.ts`) reopens the add form filled in. History's Breakfast, Lunch, Dinner, and Snacks cards start collapsed (`src/lib/dayCards.ts`). Food search (#40, `FoodLookupCard.tsx`) searches USDA FoodData Central by name or barcode through the couch-relay `/usda/` routes (`src/lib/foodSearch.ts`, relay origin in `src/config/foodSearch.ts` and CSP `connect-src`); the barcode is read from a shared-camera photo by the shared barcode reader (`readBarcodes` and `BarcodeCameraScanner` in `@hp/shared` 0.13.0), and `src/lib/barcode.ts` only turns the raw codes into UPC digits (or typed). Results are cached under `shed_food_cache_v2` (`src/lib/foodCache.ts`, cleared by Reset, not backed up; the new key leaves behind the published v1 cache and its 24-hour miss entries). Found barcodes are kept for 30 days and searches for 7; barcode misses are kept for 1 hour (`TTL.upcMiss`), because a miss costs up to 3 USDA calls at the relay and, until #199 is deployed, isn't cached there. Saved foods are checked before the cache, and saving a food with a barcode clears a cached miss for that code. Barcodes are normalized by `normalizeBarcode` (`src/lib/foodSearch.ts`: a code over 12 digits that starts with 0 drops leading zeros down to 12, because some Android detectors report a UPC-A as an EAN-13). A saved food has an optional `barcode` (the normalized digits, set from the add form's Barcode field, backed up, no database or `DATA_VERSION` change), and `src/lib/foodBarcode.ts` looks a barcode up in saved foods first (most recently used wins), then the cache and relay; when neither has it, the form's Barcode field starts with the code (#196). `npm run dev` and `VITE_FOOD_SEARCH=mock` builds use the sample relay in `src/lib/foodSearchMock.ts` and never call the live relay. Medication name suggestions (#194, `MedNameField.tsx`, `src/lib/medSuggestions.ts`) offer medications already in the journal as you type in Add > Journal > Medication, from the first letter, matched and grouped by `medKey`, most-logged first, capped at 6; picking one fills the name and its most recent non-empty dose. `public/sw.js` + `public/manifest.webmanifest` are Shed's PWA setup.
- `apps/loft/` — Loft book PWA at `/loft/` (React 19, Vite 8), built from the app template on `@hp/shared` 0.8.0 (#19, #108, #140). Open Library's public JSON APIs are called directly (no relay, no key), paced to about one request per second and cached in `loft_cache_v1`. The shared Upcoming list and the weekly Discover Popular list are written once a day to `public/data/open-library-lists.json` by `collector/` (two requests). Loft reads that file first and asks Open Library if it is missing or a list is older than seven days. Search, author pages, followed-author works, and book details stay live. CSP: `connect-src` is `https://openlibrary.org`; `img-src` is `https://covers.openlibrary.org https://archive.org https://*.us.archive.org` (covers often redirect to the Internet Archive). Saved data lives in the `loft_data` IndexedDB database (`library` and `follows` records keyed by Open Library key, and a `view` document; `src/lib/persist.ts`). Sort and filter live in `src/lib/views.ts` (modeled on Couch's `watchlistView.ts`). Pure logic in `src/lib/` has unit tests with Open Library fixtures (`npm test`).
- `apps/couch-relay/` — Cloudflare Worker that forwards an allowlist of TMDB reads (Couch) and USDA FoodData Central reads (Shed, `/usda/` routes) so the keys never ship in the public site. Its address is `https://relay.horsepocket.com`; the old `https://couch-relay.mjolnir3286.workers.dev` address still works, but Couch no longer uses it. #199 (not deployed until Kale OKs it) adds an optional `packageWeight` to the trimmed USDA food shape and caches a `/usda/upc` not-found at the edge for 6 hours (stored as a 200 marker entry, still answered as 404), so repeat scans of a code USDA lacks don't call USDA; USDA errors and 429s stay uncached.
- `.github/workflows/deploy.yml` — builds the apps (reusing unchanged ones) and publishes one GitHub Pages artifact.
- `.github/workflows/pr-checks.yml` — on every PR into `next` and every push to `next`: builds and tests only the changed apps, then reports the required check "Build and test apps".
- `.github/workflows/app-build.yml` — the reusable per-app build both of those call (see "CI and deploy per app" below).
- `.github/ci-apps.json` and `scripts/ci/` — the list of apps and the script that decides what changed.
- `.github/workflows/collect.yml` — runs daily at 12:00 UTC (7:00 AM America/New_York). Couch's collector commits `apps/couch/public/data/upcoming-releases.json` when it changes. The same workflow then runs Loft's collector, which commits `apps/loft/public/data/open-library-lists.json` when a list was fetched. A failed Loft step does not block the Couch commit. Either change calls deploy.

Each app has its own `package.json` and lockfile. Vite bases are `/`, `/couch/`, `/wad/`, `/shed/`, and `/loft/`. Each app's `BASE_PATH` in `src/config/site.ts` and the paths in its `public/manifest.webmanifest` must match its base. Build output: `dist/` in every app. Those folders are gitignored.

## Build and deploy

A push to `main` (or a manual / `workflow_call` run) deploys. Each app is built by `app-build.yml` (Node 22, `npm ci`, tests, `npm run build`), and then `scripts/ci/apps.mjs assemble` builds one folder from the per-app outputs:

- `apps/portal/dist/` → `www/`
- `apps/couch/dist/` → `www/couch/`
- `apps/wad/dist/` → `www/wad/`
- `apps/shed/dist/` → `www/shed/`
- `apps/loft/dist/` → `www/loft/`

The root `www/` folder is the Pages artifact, not a source tree.

To add an app: create `apps/<name>/` with Vite `base: '/<name>/'`; add a tile and icon in `apps/portal/src/apps.ts` (and `public/` if the icon is a file); add the app to `.github/ci-apps.json` (name, path, and `site` folder; an app with no tests sets `"test": null`). That one entry covers PR checks and the deploy. Follow the design and menu patterns below.

### CI and deploy per app (#161)

Each app builds on its own, so a change to one app doesn't rebuild the others.

- **An app's inputs** are its own folder, every `file:` dependency in its `package.json` (the frozen `packages/shared/published/<version>/` snapshot it pins), and the CI files listed under `globalInputs` in `.github/ci-apps.json` (the workflows and `scripts/ci/`). An app can add more with an optional `extraInputs` list in `.github/ci-apps.json` (for example `"extraInputs": ["packages/shared/src"]`). Couch, Shed, and Loft list `packages/shared/src`, because their tests import the live shared source. Those extra paths count for PR checks and for the deploy cache key. Changing an unpinned snapshot, or shared source for an app without that entry, changes no app until an app bumps its pin; `shared.yml` tests shared on its own. Renamed files are not hidden: a file moved from one app to another selects both. A docs-only change builds no app.
- **PR checks** (`pr-checks.yml`): the `changes` job lists the apps whose inputs changed (`scripts/ci/apps.mjs changed`), the `apps` matrix builds and tests only those, and `build-and-test` is always run. It carries the exact name "Build and test apps", which the ruleset requires, passes when the app jobs passed or were skipped, and fails when any failed or was cancelled. Never add a `paths` filter to `pr-checks.yml`. If the base commit can't be found, every app is built.
- **Deploy** (`deploy.yml`): Pages takes a single artifact, so each deploy still publishes the whole site. Every app goes through `app-build.yml` with a cache key (a hash of its folder, its pinned snapshot, the CI files, and the commands). A hit reuses the last output, which was only cached after its tests and build passed. A miss installs, tests, and builds. Then `assemble` copies the outputs into `www/` and fails if any app's output is missing or has no `index.html`, so a partial site is never published. Caches are scoped to the branch that made them, and a lost cache only costs a rebuild.
- **`app-build.yml`** is a `workflow_call` workflow. Inputs: `app-path` (required), `node-version` (22), `install-command` (`npm ci`), `test-command` (`npm test`), `build-command` (`npm run build`), `output-dir` (`dist`), `artifact-name` (uploads the output when set), `cache-key` (reuse built output when set), and `ref`. An empty command skips that step. The inputs are documented at the top of the file. A native Android build can call it with its own commands and output folder, or add inputs such as a Java version.
- **Workflow changes** are reviewed by Prok Cop. Don't change repo Actions, ruleset, or security settings from a PR.

The relay is deployed separately with `npx wrangler deploy` from `apps/couch-relay/`. Do not redeploy it unless a change needs it.

### Moving the site to another address

Saved data (IndexedDB and `localStorage`) belongs to one origin, so it does not follow a domain change (#162).

- **Before the move:** tell people to Download backup in each app and import it at the new address. The move to horsepocket.com used a temporary `MoveNotice` (`@hp/shared` 0.9.0, removed in 0.10.0). For another move, recover it from the `shared-v0.9.0` tag and remove it again afterwards.
- **While a custom domain is active,** GitHub Pages answers the old github.io address with a 301 that nothing on the device can override. The old origin's data stays in the browser, and it returns only if the custom domain is removed again.
- **Paths:** the site now serves from the domain root (`/`, `/couch/`, and so on), without the repository name. Keep every Vite `base`, `BASE_PATH`, and manifest `start_url`, `scope`, and icon path in step with that. GitHub forwards old `github.io/horse_pocket/<app>/` links to the same path on the domain.
- **Service workers:** navigations are fetched with `cache: 'no-cache'` and a redirected response is never cached, so a 301 the browser's HTTP cache kept can't outlive the redirect. Keep that in each `public/sw.js` and in `templates/app/public/sw.js`.
- **If a stale 301 still sticks** after the domain is removed, never tell people to clear site data (that deletes their data). Open the app with a different URL on the old origin, for example `/couch/?recover=1`, or clear only "Cached images and files" in the browser. Then use Download backup first.

## Design

Keep the look conservative and neutral. Follow the device light and dark setting (`prefers-color-scheme`); do not add a theme toggle unless the user asks. No ad banners. Keep credits compact in About, in fine print.

Use a 768px breakpoint. On phones, put primary tabs at the bottom, with a sideways swipe on the tab bar only (no wraparound); on wider screens, put a tab bar under the header. Couch, Wad, Shed, and Loft all do this. Wad has four tabs (Income, Taxes, Expenses, Plan) at every width.

Make controls accessible: `aria-label` on icon-only buttons, focus traps and Escape-to-close on menus and dialogs, restore focus on close, and honor `prefers-reduced-motion`.

Reuse these theme colors; do not invent a new palette.

**Portal and Couch** share an indigo/slate palette.

- Dark: bg `#0b0e14`, elevated `#121722`, card `#161c2a`, text `#f8fafc`, muted `#94a3b8`, accent `#6366f1`, accent-bright `#818cf8`. Horse mark: fg `#818cf8`, bg `#1b2240`. Couch icon: outline `#cbdcf0`, fill `#438188`.
- Light: bg `#f4f4f5`, elevated `#fafafa`, card `#ffffff`, text `#18181b`, muted `#52525b`, accent `#4f46e5`, accent-bright `#4338ca`. Horse mark: fg `#4338ca`, bg `#e0e7ff`. Couch icon: outline `#132347`, fill `#458289`.

**Wad** uses the same shared theme tokens (`@hp/shared` `theme.css`). Only its icon keeps its own colors.

- Wad icon, light: outline `#14532d`, fill `#00e64d`. Dark: outline `#b8f5c8`, fill `#12b35a`.

## Icons

Reuse the user's artwork; do not redraw it. The Wad icon is the user's original wallet (word removed) inside the shared clipped-corner frame (`wad-icon.png`, plus 192/512 and maskable PWA icons in `apps/wad/public/icons/`). The portal mark is a hand-drawn SVG horse head in the same clipped-corner frame, in the horse theme colors (`--hp-fg`, `--hp-bg`). The Couch icon is the existing two-color loveseat inside the same clipped-corner frame (`couch-icon.png`, plus 192/512, maskable, and apple-touch icons in `apps/couch/public/icons/`). The PNG frame uses the loveseat outline `#132347` on the existing `#eef2f7` interior; the SVG favicon follows the device theme with `--couch-outline` and `--couch-fill`. Shed is the top of a Nutrition Facts label (blank text lines, thick and thin bars) in the clipped-corner frame (`--shed-outline`, `--shed-fill`, same colors as the horse mark), with a simplified `favicon.svg` for 16px. Loft is Kale's rocking chair (`loft-icon.png` on the portal, plus 192/512, maskable, and apple-touch icons in `apps/loft/public/icons/`); the SVG favicon follows `prefers-color-scheme`. An app's icon is its favicon, its PWA icons if it is a PWA, and its portal tile. Keep icons flat, simple, and in one or two theme colors.

## Shared app patterns

Each mini app should have a left SideMenu with:

- a ‹ Horse Pocket link back to the portal
- Help
- About
- Install, only if the app is a PWA (Couch, Wad, Shed, and Loft all are)
- a Your Data section with Export and Import JSON, plus the note that data is saved on this device only and that clearing browser data erases it

Help is the shared `HelpSheet`, written in each app's `HELP.md`, with collapsible sections and icons. About is the shared `AboutSheet`: a short description, "Made by Horse Pocket", the shared "built with" line, links to the portal Terms of Use, Privacy Policy, and Data Collection pages, and compact source credits. Couch also credits TVmaze, TMDB, and JustWatch. The header shows a small muted `SITE.brandLine` ("from Horse Pocket") under the app name, and the About title and the install texts use `SITE.fullName` ("<App> from Horse Pocket") (#160). Dialogs use a focus trap.

Help and About are user docs: keep each Help entry to a line or two in plain words, and keep technical detail (formulas, file names, versions, how it works) in the READMEs and this guide.

`@hp/shared` 0.4.0 adds the header search (`HeaderSearch`) and the sort menu and filter chips (`SortSelect`, `FilterChips`, `ListControls`). List tabs filter loaded data on the device. Discover still searches online when the field is submitted. The text is not saved and clears when the tab changes. Loft uses them (#108). The other apps keep their own controls until a later migration.

`@hp/shared` 0.5.0 adds the live camera and on-device text reading (#109), moved out of Shed: `CameraScanner` with `@hp/shared/styles/camera.css`, the frame checks, `createOcrReader`, and `copyOcrAssets` (`@hp/shared/ocr-assets`). The app passes the frame shape, limits, hint wording, and a `loadTesseract: () => import('tesseract.js')`, so shared has no limits of its own and tesseract.js stays lazy and local. The app's CSP needs `'wasm-unsafe-eval'` and `worker-src 'self'` (Shed uses `worker-src 'self' blob:`) and no extra host. Each app names its model entry through `app` (`shed-ocr`) and adds that key to its Reset app data. Shed is the first app on it.

`@hp/shared` 0.6.0 adds `FloatingAddButton` (a fixed round add button, with long press then drag to move it, snapping to an edge) and `floatingPosition` (`parseFloatingPosition` and the position math). The app owns the storage key and passes the position in, so shared holds no storage. Shed is the first app on it; Loft can use it for its add action.

`@hp/shared` 0.7.0 adds `saveUserData` (save the person's own data and track a failed save), `SaveFailureBanner` (a persistent alert with a Download backup button), and a storage-use line in the menu's Your Data section. Save user-created data with `saveUserData`, not `writeStorage`; caches keep `writeStorage`. This is step 1 of #140.

`@hp/shared` 0.8.0 adds the app's own IndexedDB database (`openAppDatabase` and `AppDatabase`, `<appId>_data`; records keyed by id, saves write only what changed), `migrateFromLocalStorage` (a one-time, verified move of old localStorage data; remove it in a later release), `useStartupLoad` and `StartupScreen` (the loading and can't-open screens), and a 50 MB import cap. `createResetPlan` deletes the app's database. `SideMenu` takes a `database` prop and shows usage from `navigator.storage.estimate()`. Old single-app backup files are no longer read. `templates/app` is on it. Step 3 of #140; each app moves in its own PR, and until it does its data stays in `localStorage` as described below. User-created data goes in the database; small view settings may stay in `localStorage` with `saveUserData`. Change no stored data shape in an app before its move lands.

Couch's Watchlist and Watched are the model for saved items: a bookmark that adds or removes an item, a separate Watched (Loft: Finished) check, and an eye toggle in the filter row that hides watched or finished items by default. Loft's Readlist follows it.

There are no accounts. User data stays on the device. Wad, Shed, Loft, and Couch keep their data in IndexedDB (#140), and all four export a versioned JSON backup in the shared `horse-pocket-backup` format. Older single-app files (`app`, `version: 1`, `exportedAt`) still import. Wad's database is `wad_data` with one `data` document (budget and plan together); `wad_data_v1` is read only once, to move old data. Shed's database is `shed_data` with stores `profile`, `foods`, `log`, `plan`, `water_days`, `water_settings`, `journal`, and `journal_filter` (the Journal, always on; a journal entry never changes calories). The `shed_*_v1` `localStorage` keys are read only once, to move old data (`src/lib/persist.ts`); only `shed_add_button_v1` stays in `localStorage`. Lists are sorted again on load, since the database returns records by id. Loft's `loft_*_v1` `localStorage` keys are read only once, to move old data (`src/lib/persist.ts`); only `loft_cache_v1` (the Open Library cache, not backed up) stays in `localStorage`. The Readlist is sorted newest added first and followed authors oldest followed first on load. Couch's database is `couch_data` with stores `follows`, `alerts`, and `watched` (one record each) and `leads` (the followed lead names as one document). The old `couch_*_v1` and `horse_pocket_followed_leads_v1` keys are read only once, to move old data (`src/services/persist.ts`). The small settings (Hide watched, My services, the welcome card, the Upcoming and Watchlist filters and sorts, and the last check time) and the TMDB and TVmaze caches stay in `localStorage` (`src/lib/cache.ts` keeps them under about 1 MB together, oldest saved entries first, and trims them first when a write fails). Follows and alerts are sorted newest first on load. Couch's backup format is unchanged, except that `filters.watchlistOnly` is now required. Loft's data version 2 replaced To Read and Read shelves with a Finished marker; version 1 saved data and backups are no longer read, and Loft refuses version 1 backups. When you add stored fields, use a new or bumped `_vN` key so old data is not silently broken.

All apps share one origin (`horsepocket.com`), so storage and caches are shared too. Prefix every `localStorage`/`sessionStorage` key and Cache Storage name with the app's name (`couch_`/`couch-`, `wad_`/`wad-`, `shed_`/`shed-`, `loft_`/`loft-`), and only delete your own prefix in a service worker's `activate` step. Never call `localStorage.clear()` or delete every cache. Each app's menu has **Reset app data** (every app builds its plan with `createResetPlan` from `@hp/shared`; Couch adds its legacy `horse_pocket_*` keys), which clears only that app's keys, caches, and service worker; add any new non-prefixed key to that app's reset plan. Bump the app's `sw.js` cache version when cached files change.

Security: each app's `vite.config.ts` adds a `<meta>` Content-Security-Policy and referrer policy at build time (GitHub Pages can't send headers). If an app needs a new host, add it to that app's CSP and test the built site for violations. External links and `window.open` in Couch go through `safeHttpUrl` (`src/lib/safeUrl.ts`). Importers refuse files over the shared cap (`MAX_IMPORT_BYTES`: 50 MB from `@hp/shared` 0.8.0, 5 MB before) and rebuild objects from known fields only.

## Data and cost

Nothing that costs money. Use free APIs and plans only. Do not scrape sites, and do not do anything that goes against a service's terms. Couch's collector uses the public TVmaze API only, not HTML scraping or publisher feeds (#169). Loft's collector makes two paced Open Library JSON reads a day (recent books and the weekly popular list) and stores cover ids only.

Never put secrets in public code or in GitHub Pages builds. The TMDB token lives only as the Cloudflare Worker secret `TMDB_TOKEN` on `couch-relay` (free plan, 100,000 requests/day). The relay allowlists methods, origins, paths, and query params, and caches successful responses (30 minutes for search, 24 hours for the other allowed routes). Do not add paid Cloudflare features or upgrade the plan. The relay only allows `localhost`/`127.0.0.1` origins when the `ALLOW_LOCAL_ORIGINS` var is `"true"` (local dev only), and returns generic JSON errors instead of TMDB's error bodies.

## Workflow

Turn ideas into GitHub issues labeled `idea`, plus an app label, and refine them in comments. The `ready` label means the user agreed.

Minor fixes, formatting, and visuals on a ready issue may be published without asking again. Major features need the user's approval before they go live. Before pushing anything else, ask if they want anything changed and offer suggestions.

Push back on bad design or best-practice problems before implementing. Do not just build a request that would hurt the app.

Test at 360px and 1280px, in both light and dark mode, before publishing.

Work on a feature branch. Never force-push. A push to `main` publishes the site, so do not merge until required approval is in hand. If the shared checkout is already on another bot's branch, use a git worktree instead of switching branches.
