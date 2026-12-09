# App template

An empty Horse Pocket app shell. It is **not built, not deployed, and not
listed in any workflow**. It is a starting point to copy, not a live app.
The existing apps in `apps/` are the working examples.

It uses `@hp/shared` through a pinned snapshot
(`packages/shared/published/0.8.0`). The portal is not involved.

## What you get

- Vite, React 19 and TypeScript, set up like the other apps.
- Header, side menu, Help, About, install prompt, and tab bar from `@hp/shared`.
- Help is written in `HELP.md` (an intro, `##` sections, and `- **Label**: text`
  items, with an optional `[Icon]`). The `helpMd` plugin turns it into data at
  build time, and a bad file fails the build. Icon names live in
  `vite.config.ts` and `src/config/help.tsx`. See the shared README.
- A per-app legal notice (`<app>_legal_ack_v1`). **Reset app data** clears it.
  It is left out of backups.
- Saved data in the app's own IndexedDB database (`<app>_data`), with a loading
  screen and a failed-save banner. Reset and backup export/import are wired up,
  with import rebuilt from known fields (`src/lib/data.ts`).
- A generic service worker and an SVG-only manifest.
- A build-time Content-Security-Policy that allows `'self'` only.
- A placeholder note field and two empty tabs. Delete them.

## Start a new app

1. Copy this folder to `apps/<name>`.
2. Rename every `my-app` / `My App`:
   - `package.json` name
   - `src/config/site.ts` (`APP_ID`, `BASE_PATH`, `SITE`, `LEGAL_DETAILS`)
     `SITE.brandLine` is the small line under the app name, and `SITE.fullName` is the full name ("<App> from Horse Pocket") used for the About title and the install texts (#160).
   - `vite.config.ts` (`base`)
   - `public/manifest.webmanifest` and `public/sw.js` (`PREFIX`, cache names)
   - `index.html` titles
3. Add PNG icons if the app should be installable on all platforms.
4. Run `npm install`, `npm test`, and `npm run build`.
5. Replace the placeholder data model, tabs, `HELP.md`, and legal details.

## Before the PR

Follow the checklist in [AGENTS.md](../../AGENTS.md) and
[CONTRIBUTING.md](../../CONTRIBUTING.md). In short:

- Storage and cache keys use the app prefix, and Reset and backup cover them. The
  database is named from `APP_ID`, so Reset deletes it. User data goes in the
  database, not localStorage.
- Flag any new host. Do not add it to the CSP silently.
- Bump `<app>-shell-vN` in `public/sw.js` when shipped files change.
- Legal wording is reviewed for what the app actually stores (for example PHI).
- The auditor wires the app into `deploy.yml`, and Grok Bot adds it to the portal.

See [packages/shared/README.md](../../packages/shared/README.md) for the
shared API and the `resolve.dedupe` / `paths` setup, and
[docs/BOT_GUIDE.md](../../docs/BOT_GUIDE.md) for layout and design.
