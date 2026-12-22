# Changelog

All notable changes to Couch are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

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

