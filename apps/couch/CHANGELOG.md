# Changelog

All notable changes to Couch are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.12.11] - 2027-01-02

### Changed

- Upcoming uses the shared platform filter menu. The filter still works the same way. Service worker shell cache `couch-shell-v72` to `couch-shell-v74`.

## [0.12.10] - 2027-01-01

### Changed

- Added ESLint (`npm run lint`) and addressed lint errors without changing behavior.

## [0.12.9] - 2027-01-01

### Changed

- Upcoming now receives its daily list without needing a new version of the app, and the last list remains available offline.
- Upcoming fetches its daily list from the relay at runtime instead of a bundled file (#228). The service worker tries the network first and keeps the last successful response for offline use. Service worker shell cache `couch-shell-v70` to `couch-shell-v71`.
- The daily refresh script is now `npm run refresh-daily-lists` (`daily-lists/refreshDailyLists.ts`), with previous and output paths passed as arguments.


## [0.12.8] - 2026-12-24

### Changed

- Teal accent, matching the app icon: `#8fc4be` in dark mode with dark text on accent fills, `#2f5f5c` in light mode.
- The header and side menu show the app icon from `favicon.svg` instead of the old inline couch drawing.
- The Lists manager from the side menu keeps the app header, menu button, and tabs visible (shared 0.34.0).
- Service worker shell cache `couch-shell-v69` to `couch-shell-v70`.

- New app icon: the same artwork in Jockey's rounded squircle style, with a dark gradient background, a subtle metallic rim and shaded depth. The PNG icons are rendered from the new `favicon.svg`: the 192/512 icons are transparent outside the squircle, and the maskable and apple-touch icons fill the square with the background and a slightly smaller glyph. `couch-icon.png` is rendered the same way. Service worker shell cache `couch-shell-v68` to `couch-shell-v69`.

## [0.12.7] - 2026-12-24

### Changed
- Moved to `@hp/shared` 0.33.3.
- Lists: Share in a list's ... menu and the Share icon in an opened list open the share sheet directly, or save the file where sharing files isn't supported. Save file is a separate item in the ... menu and a separate icon in the opened list. The Save file / Share panel is gone, so lists no longer move down and the panel no longer stays open when Lists is reopened.
- Service worker shell cache `couch-shell-v67` to `couch-shell-v68`.

## [0.12.6] - 2026-12-23

### Changed
- Moved to `@hp/shared` 0.33.1.
- Achievements: the line at the top of the Achievements screen is gone.
- Service worker shell cache `couch-shell-v66` to `couch-shell-v67`.

## [0.12.5] - 2026-12-23

### Fixed
- Moved to `@hp/shared` 0.32.1.
- On a title card, **Add to...** and **Remove from...** in the ellipsis menu now open the list picker on top of the card instead of behind it, so a list can be picked without closing the card first. Choosing lists and tapping Done returns to the title card (#444).
- Service worker shell cache `couch-shell-v65` to `couch-shell-v66`.

## [0.12.4] - 2026-12-23

### Fixed
- Moved to `@hp/shared` 0.31.3.
- On a title card, the ellipsis menu, Watched, and X buttons sit in the top-right corner of the header again (#444).
- In Alerts, the top alert is no longer partly hidden behind the pinned toolbar (#330).
- Service worker shell cache `couch-shell-v64` to `couch-shell-v65`.

## [0.12.3] - 2026-12-23

### Changed
- Moved to `@hp/shared` 0.31.2.
- In Lists, each list shows its name and a ⋮ menu with Rename, Share, and Delete, instead of an editable name, an item count, and separate export and delete buttons. Tapping a list opens it full screen with its titles, which work like Watchlist rows. The pinned header has the list name, a pencil to rename it, Share, and an X (#444).
- Touch and hold a title on Discover (rows and search results) or in a list opened from Lists to select several. The bottom bar marks them watched or unwatched, adds them to lists, removes saved ones, and cancels. On Discover, unsaved titles are saved to the Watchlist first, Add to... also offers Watchlist, and remove shows only when a selected title is saved. Back clears the selection first (#444).
- Service worker shell cache `couch-shell-v63` to `couch-shell-v64`.

## [0.12.2] - 2026-12-23

### Changed
- Moved to `@hp/shared` 0.31.1.
- Every title on Discover, search results, Watch Next, More like this, Upcoming, and Platforms has one ⋮ menu instead of the watched check and bookmark buttons: Add to Watchlist, Add to..., Remove from..., and Mark watched or unwatched. Upcoming names with no match offer Add to Watchlist or Remove from Watchlist, plus Mark watched or unwatched (#444).
- A title's details show the ⋮ menu, the watched eye, and the X together at the top right, and no longer have a button bar at the bottom (#444).
- The Watchlist tab in the bottom navigation no longer shows a count badge (#444).

## [0.12.1] - 2026-12-23

### Changed
- Moved to `@hp/shared` 0.31.0.
- The Watchlist tab picks a list from a compact dropdown, with **Watchlist** as the first choice instead of All (#444).
- Watchlist rows have one ⋮ menu instead of the watched and trash buttons: Add to..., Remove from..., and Mark watched or unwatched (#444).
- A title's details show an eye button for watched and a ⋮ menu: Add to Watchlist (when it isn't saved), Add to..., Remove from... (when it is saved), and Mark watched or unwatched (#444).
- While selecting on the Watchlist, the bottom bar adds a watched button next to remove, add, and the X. On Watchlist, remove opens Remove from... (#444).
- Lists in the menu opens full screen, and sharing a list works on Chrome and Edge for Android (#444).
- Service worker shell cache `couch-shell-v61` to `couch-shell-v62`.

## [0.12.0] - 2026-12-23

### Added

- Custom watchlists (#444): make, rename, and delete lists under **Lists** in the menu, filter the Watchlist tab by list, touch and hold titles to add them to lists, and remove them from a list with Undo. A title on no other list leaves the Watchlist too.
- Export or share one list as its own file, without watched marks, and import one without replacing anything.
- Full backups include lists. The backup data version is 2; older backups still import.

### Changed

- Upgraded `@hp/shared` to 0.30.0.
- IndexedDB `couch_data` version 3 (adds the `lists` store), and the move to `couch.horsepocket.com` (`subdomain.json` and the backup bridge) carries lists. Service worker shell cache `couch-shell-v60` to `couch-shell-v61`.

## [0.11.6] - 2026-12-22

### Changed
- Backup file names are now `hp-<app>-YYYY-MM-DD.json` (or `.encrypted.json`), with `@hp/shared` 0.29.2.

## [0.11.5] - 2026-12-22

### Changed

- The build can also target `couch.horsepocket.com` (subdomain move, #228). The app at `/couch/` works as before.

## [0.11.4] - 2026-12-22

### Fixed

- The service worker file was cut off and could not install; restored, including opening Couch from a notification tap.

### Changed

- Uses `@hp/shared` for URL helpers and the unsafe-key check instead of local copies.
- Service worker shell cache `couch-shell-v59` to `couch-shell-v60`.

## [0.11.3] - 2026-12-21

### Changed
- Upgraded `@hp/shared` to 0.29.1, so the side menu's Reset confirm bar says "All your data will be cleared. Are you sure?", and dropped the `resetDescription` it no longer shows.
- Service worker shell cache `couch-shell-v58` to `couch-shell-v59`.

## [0.11.2] - 2026-12-21

- Upgraded `@hp/shared` to 0.28.0 (#417, #419). The header, search bar and tab bar use the shared `AppChrome`, keeping Couch's mark and alerts bell.
- Removing a Watchlist item (from a card, the title card, the Watchlist trash, or an Upcoming lead) shows an Undo toast with a slim countdown bar that puts the item back where it was. Watched marks are stored apart from the Watchlist and stay as they were.
- Deleting an alert and Clear read alerts show Undo toasts. Undo puts the alerts back and lets checks list them again.
- The side menu's Reset app data uses the shared toast-style confirm bar.
- Service worker shell cache `couch-shell-v57` to `couch-shell-v58`.

## [0.11.1] - 2026-12-21

### Changed

- Upgraded `@hp/shared` to 0.27.0 (#404).
- The title card is the shared `ModalSheet` with the pinned top-right circle `X`, and the bottom Close button is gone. Watchlist and Watched stay pinned at the bottom. The title sits in the pinned header with the poster below it.
- Synopsis, Where to watch, Top cast, Seasons & episodes (TV), and More like this are all collapsed-by-default headers with the same chevron, shown as soon as the card opens. Where to watch, Top cast, and Seasons & episodes load only when expanded. Cards opened from Upcoming or Watchlist load the synopsis when Synopsis is expanded, so every tab shows the same card. Shows on your list still check TVmaze for caught up when the card opens.
- The welcome card uses the shared `ModalSheet`, dropping its copied focus-trap code. Service worker shell cache `couch-shell-v55` to `couch-shell-v56`.

## [0.11.0] - 2026-12-20

### Added
- Upcoming All / Shows / Movies filter (#371): the Upcoming tab has Watchlist's All / Shows / Movies chips on a second row under Platforms, Sort, Hide watched, and Watchlist only. Shows keeps the TVmaze episodes, Movies keeps the TMDB movies, and All shows both. The chips work together with the other Upcoming filters, sort, and search. Service worker shell `couch-shell-v55`.

## [0.10.2] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.2, so Export can offer Save file or Share on devices that can share files.
- Upcoming movies (#173): the Upcoming tab shows upcoming US theatrical movies from TMDB next to the TVmaze episodes, sorted together by release date. Each movie shows its poster, release date, and a Movie label. Tap a movie to open its details, and use the bookmark and check as on other titles. Movies are fetched on the device through the relay's new `/tmdb/upcoming-movies` route; if the relay can't be reached, Upcoming shows the TV episodes as before. Service worker shell `couch-shell-v54`.

## [0.10.1] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.1, so the Alerts sheet keeps its title, toolbar, and Close button pinned while only the alerts list scrolls.

## [0.10.0] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.0, so the menu backup buttons read Export and Import.
### Added
- Watch Next random pick (#157): while the Watch Next panel on the Watchlist tab is open and its suggestions have loaded, a small die button beside the heading opens one of the loaded suggestions at random in its usual title card. Tap it again for another pick. It doesn't reload or change the suggestions and makes no relay calls.

### Fixed
- Restored the styles (detail sheet actions, episodes and seasons, Watch Next, Discover rows, More like this, Platforms, and the rest of the file) that were dropped by mistake in #344, the same kind of truncation fixed for Shed in #348. Service worker shell `couch-shell-v49`.

- Upgraded `@hp/shared` to 0.24.0, so About no longer links to the retired Data Collection page (#261).

### Changed
- TVmaze JSON lookups (show lookup by IMDb or TheTVDB id, show status with next and previous episode, episodes, and TVmaze-only cast) go through the Horse Pocket relay at `relay.horsepocket.com/tvmaze/...` (#259). Poster and cast images stay direct. The CSP `connect-src` no longer lists `api.tvmaze.com`. Service worker shell `couch-shell-v48`.
- Help no longer mentions Achievements, so they stay a surprise behind the locked menu entry (#327).
- Aligned Couch sheet layering (shared z-index 70), app shell/main padding, toast/achievement-toast positioning, button sizing, `.pill-btn`, and `.small` with `@hp/shared` 0.23.0 (#264, #231).
- Updated shared and Couch in-app wording (About intro, Welcome Watchlist line with bookmark icon, first-visit notice, Help intro + GitHub Discussions link, menu data/storage lines, removed Lucide credit) and upgraded `@hp/shared` to 0.22.0 (#240, #242, #214).

### Fixed
- Two open tabs no longer lose each other's followed lead names (#152). The `leads` store keeps the names as field records instead of one document (the old document is moved once, checked first), and a tab reloads its lists when another tab saves.

## [0.9.0] - 2026-12-17

### Added

- Shared Alerts sheet (#330, `@hp/shared` 0.21.0). The header bell opens the Alerts sheet, with an unread count badge. The sheet has the alerts range (**Off**, **Past day**, **Past week** default, **Past month**, **Past year**), a compact icon toolbar (Refresh, Mark all read, Mark all unread, Clear read, and a notify button shown only while notification permission hasn't been asked), and rows with a read/unread check mark and the trailing red trash icon. Tapping a row marks it read and opens the show. New-episode alerts only count episodes that aired within the range; deleted alerts (row trash or **Clear read**) stay gone, and a listed alert you marked read stays read; deleted alert IDs are saved on the device. When the range is **Off**, the bell is grayed out and crossed out and checks are skipped. All alert state (range, alert items, deleted alerts) stays on the device: it isn't in backups, and Reset app data clears it.

### Changed

- The alerts card and new-episode list on the Watchlist are removed. The Watchlist tab badge shows the saved-title count. The header **Install** button is removed; Install stays in the side menu. Help describes the bell and Alerts sheet. Service worker shell cache `couch-shell-v40` to `couch-shell-v41`.
- Allowing notifications no longer shows a toast. The Help pop-up notifications line no longer says in-app alerts always work under the bell. Service worker shell cache `couch-shell-v41` to `couch-shell-v42`.

## [0.8.3] - 2026-12-16

### Added

- `licenses.txt` in the build with the license notices of the bundled packages (`@hp/shared` 0.19.0 `licenseNotices`, #248). Nothing in the app links to it. Service worker shell cache `couch-shell-v39` to `couch-shell-v40`.


## [0.8.2] - 2026-12-16

### Fixed

- Phones: after swiping sideways on the bottom tab bar to change tabs, the next tap on a tab now selects it (`@hp/shared` 0.18.0, #295). Couch now uses the shared `TabBar` (and its swipe handling) instead of its own tab bar markup, with the same tabs, badges and behavior. The platform filter menu finds the tab bar by `.primary-nav` instead of the old `.bottom-nav`. Service worker shell cache `couch-shell-v38` to `couch-shell-v39`.

## [0.8.1] - 2026-12-16

### Changed

- Title info pages get a collapsed **Top cast** section (#50), right before Seasons & episodes (after the synopsis, next-episode panel and Where to watch). Open it to see up to 12 billed actors in a sideways row like Discover's Popular rows, each with photo, actor name and character. Photos load only when opened (TMDB `w185`, lazy loading); with no photo, initials show. Hidden when a title has no cast. TMDB movies use `/movie/{id}?append_to_response=credits` through couch-relay; TMDB shows add `append_to_response=credits` to the existing `/tv/{id}` seasons call, and seasons and Top cast share that one request; TVmaze-only shows use TVmaze `/shows/{id}/cast`. Cast is cached on the device for 24 hours, like providers, external IDs and seasons. The CSP `img-src` adds `https://static.tvmaze.com` for TVmaze cast photos. Service worker shell cache `couch-shell-v37` to `couch-shell-v38`.
- Pinned top title bar (`@hp/shared` 0.17.0, #286): the title bar with the menu and the link back to Horse Pocket stays at the top while the page scrolls. The header search moved from inside the header into a `.header-below` block right after it, so on phones it scrolls away under the pinned title bar. Couch's own header style now uses the solid pinned background and keeps the top safe-area inset. Service worker shell cache `couch-shell-v36` to `couch-shell-v37`.
- Moved to `@hp/shared` 0.16.0 (#264). The welcome card and title details no longer have a close X. The welcome card closes with **Get started**. Title details, which had only the X, gets a bottom **Close** button in the shared sheet style. Escape and a tap outside still close both.
- Watchlist rows: the remove button is the shared red trash button (`TrashDeleteButton`) instead of an X, in the same place at the row's end, with the same "Remove … from Watchlist" label.
- Service worker shell cache bumped to `couch-shell-v36`.
- On a show's title card, the Seasons & episodes section starts collapsed. Tapping its header still expands it (#265). Service worker cache bumped from `couch-shell-v32` to `couch-shell-v33`.
- Upcoming: removed the "Upcoming Releases" card at the top, and the list header shows the updated-on date (for example, "Updated Dec 16, 2026") in place of the "N shown" count, keeping the platform filter note after it. The header search placeholders are "Search upcoming" on Upcoming and "Search Platforms" on Platforms (part of #263). Service worker cache bumped from `couch-shell-v33` to `couch-shell-v34`.
- Phones: the bottom tab bar no longer allows pinch-zoom, so it matches the shared tab bar (`touch-action: pan-y`, which still lets sideways swipes change tabs). Couch's phone-only override was removed (part of #264). Service worker cache bumped from `couch-shell-v34` to `couch-shell-v35`.

## [0.8.0] - 2026-12-10

### Added

- Achievements (#127), on the shared module (#49). Ten one-time unlocks, all with the same gold trophy: First Discovery (first Discover search), Watchlisted (first title added to the Watchlist), Movie Night (first movie marked watched), Episode One (first episode ticked, from the episode's own checkbox), Next Up (a Watch Next suggestion added to the Watchlist), Binge Ready (a whole show marked watched), Tuned In (first service picked), Never Miss It (episode alerts turned on), Similar Vibes (More like this opened), and Screen Legend (25 titles marked watched). The menu has an Achievements entry (locked until the first one) and a screen with the toast setting. Nobody gets any retroactively. Achievements are not in backups, and Reset clears them with the database. Help has a line about them.

### Changed

- Moved to `@hp/shared` 0.15.0. The `couch_data` IndexedDB version goes from 1 to 2 so the new `achievements` store is created. Saved lists are kept, and a test covers the upgrade. Backup export and import are unchanged and never touch the store.
- Service worker cache bumped from `couch-shell-v31` to `couch-shell-v32`.

## [0.7.0] - 2026-12-09

### Changed

- Moved to `@hp/shared` 0.14.0 (#203). Achievements stay off, and the IndexedDB version stays at 1: no store was added, so no bump was needed. The menu entry now reads "Install Couch from Horse Pocket" (#160). The menu heading is "Data", and About no longer shows the shared library version. Search shows the same small magnifier button on every tab (#175 items 3, 7, 10).
- Header Install button: hidden once Couch is installed, and styled like the other apps (`secondary-btn pill-btn`) (#175 item 1).
- Tab badges use the shared number format, so a count above 99 shows "99+". Their styles now come from the shared package, and each badged tab's accessible name includes the count (#175 item 2). Help says above 99 shows 99+.
- Neutral wording (#172): no "browser" in the data note ("Clearing app data erases them"), the notification messages (Blocked, Not supported), the first-visit notice, or Help's install line. The first-visit notice uses the agreed relay sentence.
- About shows the TVmaze license once, as a link (#175 item 5).
- Service worker cache bumped from `couch-shell-v30` to `couch-shell-v31`.
- Help: the Back up line says "under Data", and the Install line reads "Use Install in the header or the menu, or Add to Home screen." (review on #213).

### Added

- `README.md` for developers, and `src/config/adoption.test.ts`.

## [0.6.4] - 2026-12-09

### Changed

- Moved to `@hp/shared` 0.13.0 (#56). The Your Data menu now hides the backup password behind a "Protect with a password" box, with a confirm field. Backups made before still open, and Couch's import checks are unchanged. Achievements are off, and Couch's IndexedDB version stays at 1 because no store was added (#125). The 0.13.0 barcode reader is not used.
- The relay moved to `https://relay.horsepocket.com` (same routes) in the app, the build-time CSP, and the service worker's relay cache. The old workers.dev address still works but is no longer allowed by the CSP. Service worker cache bumped to `couch-shell-v30`.

## [0.6.3] - 2026-12-09

### Changed

- Header: a small muted "from Horse Pocket" line sits under the app name, at every width. The About title and the install texts say "<App> from Horse Pocket". The menu's "Install <App>" entry comes from the shared package and is unchanged for now (#160). Service worker cache bumped to `couch-shell-v29`.

## [0.6.2] - 2026-12-05

### Removed

- Publisher RSS feeds (Google News searches, Deadline, Variety TV, TVLine) from the daily Upcoming collector (#169). Upcoming now holds only the TVmaze schedule, so it has fewer entries. Older leads from those feeds are dropped from the data file. The service worker cache is bumped to `couch-shell-v28`. User-added feeds are planned in #170.

### Added

- `src/lib/feedParser.ts`: the feed parser (RSS or Atom text to Upcoming leads), moved out of the collector with its behavior unchanged and covered by tests. Nothing imports it yet, so it is not in the app bundle. It is for the user-added feeds in #170.
- `src/lib/feedMatching.ts`: the step that matched feed leads to TVmaze shows (tight name match, English only, confirmed date from the next episode), moved out of the collector with the same rules. It takes the show lookup as a parameter, so it does no network work. Also unused for now.

## [0.6.1] - 2026-12-05

### Changed

- Moved to `@hp/shared` 0.10.0, which no longer carries the moving notice. The service worker cache is bumped to `couch-shell-v27`.

### Removed

- The moving-to-horsepocket.com notice (#162). It was already hidden on the new address.

## [0.6.0] - 2026-12-05

### Changed

- Couch is served from `/couch/` on horsepocket.com instead of `/horse_pocket/couch/`. The Vite base, the manifest paths, and `BASE_PATH` follow, and the service worker cache is bumped to `couch-shell-v26` (#162). The app is named "Couch from Horse Pocket" in the install name and page title, and About says "Made by Horse Pocket" (#160).

## [0.5.1] - 2026-12-05

### Added

- A temporary message says Horse Pocket is moving to horsepocket.com at 9:00 pm EST on 4 Dec 2026 and that saved data does not move with it, with a Download backup button. On `@hp/shared` 0.9.0 (#162).

### Fixed

- The service worker fetches pages without the browser's HTTP cache and never stores a redirected response, so a permanent redirect can't stick after the address it points to is removed. Install skips any file that arrives through a redirect (#162).

## [0.5.0] - 2026-12-04

### Changed

- Couch saves your follows, new-episode alerts, watched marks, and followed leads in its own browser database (IndexedDB) instead of `localStorage`, so they no longer share the 5 MB limit with the other apps. The first start moves your saved data across once, shows a short loading screen, and then removes the old copy. If the move or the browser's database fails, Couch says so instead of starting empty. Your filters, sorts, Hide watched, My services, and the API caches stay in `localStorage`. The TMDB and TVmaze caches are now capped at about 1 MB together, dropping the oldest entries first, and are trimmed first if the browser's storage is full. Backups work as before, and Reset app data also deletes the database. Follows and alerts load back newest first. Backups from before the Watchlist-only switch (with only an Upcoming status chip) are no longer read. On `@hp/shared` 0.8.0, with the service worker cache bumped to `couch-shell-v24` (#140).

### Added

- If the browser refuses to save your follows, watched list, services, or followed leads (storage full or blocked), a message at the bottom says so and offers a Download backup button. Before, a failed save was ignored. The menu's Your Data section shows how much browser storage is used and warns when it is nearly full. On `@hp/shared` 0.7.0 (#140).

## [0.4.0] - 2026-12-03

### Changed

- Search moved to the header, shared with the other Horse Pocket apps
  (`@hp/shared` 0.5.0, #44). On Watchlist, Platforms, and Upcoming it
  filters that list as you type ("Search this list"), ignoring case and
  accents, and never calls the network. On Discover it is the online
  search ("Discover something new") and still runs only when you press
  Enter or tap Search. The separate search box on Discover is gone.
  The text clears when you switch tabs.
- Service worker shell cache bumped to `couch-shell-v22`.

## [0.3.0] - 2026-12-02

Moved onto the app template and `@hp/shared` 0.3.0 (#86). Features, saved
data, the relay, and the Upcoming collector are unchanged apart from the credit changes listed under Changed.

### Changed

- The About TMDB notice now uses the official API Terms sentence: "This
  application uses TMDB and the TMDB APIs but is not endorsed, certified,
  or otherwise approved by TMDB."
- The published Upcoming file includes a file-level TVmaze attribution
  and CC BY-SA license field. Older files without it still load.
- Colors, header chrome, menu, About, Help, install prompt, and tab swipe come
  from the shared theme and components, so Couch matches Wad and Shed. The tab
  bar stays Couch's own so it keeps its count badges. Buttons pick up the
  shared sizes, and disabled buttons are dimmed.
- Backups use the shared `horse-pocket-backup` format, with an optional
  password. Older Couch backup files still import. Import still refuses files
  over 5 MB and unsafe keys (now checked at any depth by Couch too), runs links
  through `safeHttpUrl`, and rebuilds everything from known fields.
- Reset app data uses the shared reset. It still clears only `couch_` keys,
  Couch's older `horse_pocket_*` keys, and `couch-` caches.
- The "built with" credit is now the shared default.
- Build output is `dist/`, like the other apps.
- Service worker shell cache bumped to `couch-shell-v21`.

### Added

- Help is written in `HELP.md`, with a new "Symbols and terms" section (#73).
- A first-use legal notice (terms, privacy, and data collection), like Wad and
  Shed. The welcome card shows after it.

### Removed

- Couch's own menu, About, Help (`HelpModal`), reset, media-query, and
  service-worker registration code, and CSS the shared styles now cover,
  including unused ad and plan styles.

## [0.2.1] - 2026-12-02

### Fixed

- The Upcoming collector decodes `&amp;` last when cleaning feed text, so
  `&amp;lt;` stays literal text instead of becoming `<` (code-scanning alert,
  #76). The collector is not shipped to browsers.

## [0.2.0] - 2026-11-30

### Changed

- The whole Upcoming card opens the title info, not just the title text. The
  watched and watchlist buttons and the Article link still work on their own
  (#51).

### Added

- Links to the Horse Pocket Terms of Use, Privacy Policy, and Data Collection
  pages in About (#47).
- Pins `@hp/shared` 0.1.0 and shows that version in About.
- Compact Lucide icon credit in About, to match Shed.

## [0.1.0]

Current version when this changelog was added.
