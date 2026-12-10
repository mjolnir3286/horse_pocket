# Couch

Where to watch and new-episode alerts, as a PWA served at `/couch/`. For people, see `HELP.md` (in-app Help) and the About sheet; this file is for developers.

```sh
npm ci
npm test
npm run build
npm run dev        # port 4173
npm run collect    # refreshes the Upcoming data file (TVmaze only)
```

- **Shared package:** `@hp/shared` is pinned to a published snapshot (`file:../../packages/shared/published/0.15.0`). Never edit a snapshot. The menu, About, Help, legal notice, backup (with the optional password box), reset and install come from it. The tab bar and its number badges are Couch's own markup (badge text from the shared `formatTabBadge`, styles from the shared `.nav-badge`).
- **Achievements (#127):** the list and the pure rules are in `src/lib/achievements.ts`; `earn()` calls sit where each feature is first used (`src/App.tsx`, plus `onEpisodeChecked` and `onSimilarOpened` on the title sheet). The store is never read by backup export or written by import. Raise `DB_VERSION` whenever a store is added.
- **Install:** the header Install button shows only while not installed (`useInstallPrompt`). The menu entry reads "Install Couch from Horse Pocket" (`installName`).
- **Relay:** TMDB is reached only through the relay at `https://relay.horsepocket.com` (`src/config/relay.ts`). The same host is in the build-time CSP (`vite.config.ts`) and `RELAY_HOST` in `public/sw.js`; `src/config/relay.test.ts` keeps the three in step. The TMDB token is a Worker secret and is never in this repo. TVmaze is called directly.
- **Storage:** the `couch_data` IndexedDB database (version 2: version 1 had the four list stores, version 2 adds the shared `achievements` store, `DB_VERSION` in `src/services/persist.ts`) plus `couch_*` keys. Reset clears them. Backups use the shared format, and import goes through the shared reader and then `readCouchData` (`src/services/backup.ts`).
- **Service worker:** `public/sw.js`. Bump `SHELL_CACHE` (`couch-shell-vN`) whenever shipped files change.
- **Tests:** `npm test` runs `src/**/*.test.ts` and `collector/**/*.test.ts` with tsx. Tests that need shared code import it by path, because the package entry loads React.
