# Couch

Where to watch and new-episode alerts, as a PWA served at `/couch/`. For people, see `HELP.md` (in-app Help) and the About sheet; this file is for developers.

```sh
npm ci
npm test
npm run build
npm run dev        # port 4173
npm run collect    # refreshes the Upcoming data file (TVmaze only)
```

- **Shared package:** `@hp/shared` is pinned to a published snapshot (`file:../../packages/shared/published/0.21.0`). Never edit a snapshot. The menu, About, Help, legal notice, backup (with the optional password box), reset and install come from it. The tab bar is the shared `TabBar`, with Couch's tabs and number badges.
- **Achievements (#127):** the list and the pure rules are in `src/lib/achievements.ts`; `earn()` calls sit where each feature is first used (`src/App.tsx`, plus `onEpisodeChecked` and `onSimilarOpened` on the title sheet). The store is never read by backup export or written by import. Raise `DB_VERSION` whenever a store is added.
- **Install:** Install is in the side menu only (`useInstallPrompt`); the header shows the alerts bell instead (#330). The menu entry reads "Install Couch from Horse Pocket" (`installName`).
- **Alerts (#330):** the header bell (shared `HeaderAlertsButton`, unread count badge) opens the shared `AlertsSheet`. The sheet has the backward alerts range (`Off`, `Past day`, `Past week` default, `Past month`, `Past year`), saved in `couch_alerts_range_v1`. `checkFollowedShows` takes the start of the lookback window (`alertsWindowEdge`) and returns each followed show's latest aired episode within it as a candidate (using the stored status when a show was checked in the last 6 hours). The shared `mergeAlerts` merges candidates into the list: deleted alerts stay out, listed alerts keep their read state, and new ones are added unread, so widening the range and refreshing brings in older latest episodes that weren't deleted. Deleting a row or using **Clear read** records the alert ID in `couch_deleted_alerts_v1`. With the range `Off`, checks are skipped and the bell is grayed out and crossed out. Alerts carry an optional `read` flag (missing means unread). All alert state (range, alert items, deleted alert IDs) is device-local: it isn't exported or restored in backups (older backups' `watchlist.alerts` are ignored), and Reset app data clears it. The old alerts card on the Watchlist is removed, and the Watchlist tab badge shows the saved-title count. Notifications use the shared notification helper.
- **Relay:** TMDB is reached only through the relay at `https://relay.horsepocket.com` (`src/config/relay.ts`). The same host is in the build-time CSP (`vite.config.ts`) and `RELAY_HOST` in `public/sw.js`; `src/config/relay.test.ts` keeps the three in step. The TMDB token is a Worker secret and is never in this repo. TVmaze JSON lookups (show lookup, show status, episodes, cast) also go through the relay at `/tvmaze/...` (#259); TVmaze poster and cast images stay direct from `static.tvmaze.com`. The daily collector still reads TVmaze directly.
- **Storage:** the `couch_data` IndexedDB database (version 2: version 1 had the four list stores, version 2 adds the shared `achievements` store, `DB_VERSION` in `src/services/persist.ts`) plus `couch_*` keys. Reset clears them. Backups use the shared format, and import goes through the shared reader and then `readCouchData` (`src/services/backup.ts`).
- **Service worker:** `public/sw.js`. Bump `SHELL_CACHE` (`couch-shell-vN`) whenever shipped files change.
- **Tests:** `npm test` runs `src/**/*.test.ts` and `collector/**/*.test.ts` with tsx. Tests that need shared code import it by path, because the package entry loads React.
- **Upcoming (#173, #371):** `UpcomingView` lists TVmaze upcoming episodes with TMDB upcoming US theatrical movies (`src/lib/upcomingMovies.ts`), filtered by Platforms, Hide watched, Watchlist only, and the header search, then sorted. The All / Shows / Movies chips (`UPCOMING_TYPE_FILTERS`, `filterUpcomingByType`) sit on a second row and keep episodes, movies, or both. The type choice lasts for the session, unlike Platforms, Sort, and Watchlist only, which are saved.
