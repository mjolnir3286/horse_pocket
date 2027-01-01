# App template

An empty Horse Pocket app shell. How to use it is in this file; `README.md` and `CHANGELOG.md`
are technical stubs for the copied app, so a new app starts with its own docs (#218).
The template is **not built, not deployed, and not
listed in any workflow**. It is a starting point to copy, not a live app.
The existing apps in `apps/` are the working examples.

It uses `@hp/shared` through a pinned snapshot
(`packages/shared/published/0.31.3`). The portal is not involved.

## What you get

- Vite, React 19 and TypeScript (`^5.8.3`), with the ESLint config and `lint` script the apps use.
- Header and tab bar through the shared `AppChrome` (no Install button in the header; Install is in the side menu only, #330), which keeps the header, the optional `.header-below` search bar, and the tab bar in the order `chrome.css` expects. Toasts use the shared `Toast` / `useToast`, which can offer an **Undo** action. Side menu, Help, About, install prompt, and tab bar from `@hp/shared`.
  The menu's Install entry uses `SITE.fullName`.
- Help is written in `HELP.md` (the shared intro, `##` sections, and `- **Label**: text`
  items, with an optional `[Icon]`). `HelpSheet` links to the app's GitHub Discussions
  category via `discussionsCategoryUrl(APP_ID)`. An app that uses the camera and processes
  photos on the device adds `Photos are processed on your device.` to its `HELP.md`.
  The `helpMd` plugin turns `HELP.md` into data at build time, and a bad file fails the
  build. Icon names live in `vite.config.ts` and `src/config/help.tsx`. See the shared README.
- A per-app legal notice (`<app>_legal_ack_v1`). **Reset app data** clears it.
  It is left out of backups.
- Saved data in the app's own IndexedDB database (`<app>_data`), with a loading
  screen and a failed-save banner. Reset and backup export/import are wired up,
  with import rebuilt from known fields (`src/lib/data.ts`).
- A generic service worker and a manifest named "<App> from Horse Pocket", with placeholder PNG,
  maskable icons in `public/icons/` rendered from `favicon.svg`. Replace them with the app's icon.
- A build-time Content-Security-Policy that allows `'self'` only.
- The shared floating add button (`FloatingAddButton`, as in Shed) as the app's Add action. Press and hold,
  then drag, to move it; the spot is saved under `<app>_add_button_v1` in localStorage (not backed up, cleared by Reset).
  `.app-main` gets bottom padding so the button doesn't cover content. See `src/lib/addButton.ts`.
- Shared layout/text helpers (`.view`, `.view-title`, `.card`, `.pill-btn`, `.muted`, `.small`, `.visually-hidden`), pinned headers and bottom form actions (`.hp-form-actions` inside `ModalSheet`, plus `FullScreenView` for full-screen views), and red trash icon deletes (`TrashDeleteButton`) from `@hp/shared`. See [`docs/ux-patterns.md`](../../docs/ux-patterns.md) for UX guidelines.
- An app config test (`src/lib/app.test.ts`) that checks the shared pin, base path, service worker prefix and CSP.
- A placeholder note field and two empty tabs. Delete them.

## Start a new app

1. Copy this folder to `apps/<name>`, without `TEMPLATE.md`.
2. Rename every `my-app` / `My App`:
   - `package.json` name
   - `src/config/site.ts` (`APP_ID`, `BASE_PATH`, `SITE`, `LEGAL_DETAILS`)
     `SITE.brandLine` is the small line under the app name, and `SITE.fullName` is the full name ("<App> from Horse Pocket") used for the About title and the install texts (#160).
   - `vite.config.ts` (`base`, and `appName` for `licenseNotices`)
   - `public/manifest.webmanifest` and `public/sw.js` (`PREFIX`, cache names)
   - `index.html` titles
   - icon paths in `public/manifest.webmanifest`
3. Replace the placeholder icons in `public/icons/` and `public/favicon.svg` with the app's icon.
4. Set `SHELL_CACHE` in `public/sw.js` to `<app>-shell-v1`, and start `CHANGELOG.md` fresh.
5. Run `npm ci`, `npm test`, `npm run lint`, and `HP_SUBDOMAIN=1 npm run build`.
6. Replace the placeholder data model, tabs, `HELP.md`, and legal details.

## Portal tile

`portal.json` describes the app's tile on the Portal. The Portal finds every `apps/*/portal.json` together with that app's `public/favicon.svg` at build time and sorts tiles alphabetically by `name` by default, so filling it in is normally enough to get a tile; the Portal itself doesn't need edits.

- `id`: the app's stable id, usually its folder name.
- `name`, `blurb`: the tile's title and the short line under it.
- `path`: the app's site folder with a trailing slash, such as `stall/`.
- `category`, `description`, `cta`: kept with the tile for future Portal features.

Keep the wording as settled for the app, and change the tile's text here rather than in the Portal.

## Before the PR

Follow the checklist in [AGENTS.md](../../AGENTS.md) and
[CONTRIBUTING.md](../../CONTRIBUTING.md). In short:

- Storage and cache keys use the app prefix, and Reset and backup cover them. The
  database is named from `APP_ID`, so Reset deletes it. User data goes in the
  database, not localStorage.
- Flag any new host. Do not add it to the CSP silently.
- Bump `<app>-shell-vN` in `public/sw.js` when shipped files change.
- Legal wording is reviewed for what the app actually stores (for example PHI).
- Register the app in `.github/ci-apps.json`.
- Fill in `portal.json` so the app gets a Portal tile (see "Portal tile" below).

See [packages/shared/README.md](../../packages/shared/README.md) for the
shared API and the `resolve.dedupe` / `paths` setup, and
[docs/BOT_GUIDE.md](../../docs/BOT_GUIDE.md) for layout and design.

## Optional: custom lists

The template doesn't include them. An app where people group their own items can add tap-and-hold multi-select,
a list dropdown, a full-screen side menu lists manager, the ellipsis `ActionMenu`, and single-list export/import from `@hp/shared` (0.31.0). Follow
"Custom lists" in [packages/shared/README.md](../../packages/shared/README.md) and
[docs/ux-patterns.md](../../docs/ux-patterns.md), and include the lists in the app's backup and Reset.
