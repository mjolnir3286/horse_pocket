# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Fixed

- The service worker file was cut off and could not install; restored, including offline caching.

### Changed

- Shorter achievement hints.
- Help no longer keeps naming the book data source.
- Service worker shell cache `loft-shell-v32` to `loft-shell-v33`.

## [0.10.5] - 2026-12-21

### Changed
- Upgraded `@hp/shared` to 0.29.1, so the side menu's Reset confirm bar says "All your data will be cleared. Are you sure?", and dropped the `resetDescription` it no longer shows.
- Service worker shell cache `loft-shell-v31` to `loft-shell-v32`.

## [0.10.4] - 2026-12-21

- Upgraded `@hp/shared` to 0.28.0 (#417, #419). The header, search bar and tab bar use the shared `AppChrome`, keeping Loft's mark and alerts bell.
- Removing a Readlist book that has a rating or notes asks first with the shared toast-style confirm bar (circle X and check), replacing the old confirm popup and inline confirm.
- Removing a Readlist book shows an Undo toast with a slim countdown bar that puts the book back where it was, with its rating and notes. Unfollowing an author (from the Authors list, Discover, or a book card) unfollows right away and shows an Undo toast that puts the author back where they were.
- Deleting an alert and Clear read alerts show Undo toasts. Undo puts the alerts back and lets checks list them again.
- The side menu's Reset app data uses the shared toast-style confirm bar.
- Service worker shell cache `loft-shell-v30` to `loft-shell-v31`.

## [0.10.3] - 2026-12-21

### Changed

- Upgraded `@hp/shared` to 0.27.0 (#404).
- The book card and the author books sheet use the pinned top-right circle `X`, and their bottom Close button is gone. On the book card, Readlist and Finished stay pinned at the bottom, and Description is a collapsed-by-default header that always shows, like Synopsis on Couch's title card.
- The Remove question keeps Remove and Keep pinned at the bottom. Service worker shell cache `loft-shell-v29` to `loft-shell-v30`.

## [0.10.2] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.2, so Export can offer Save file or Share on devices that can share files.

## [0.10.1] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.1, so the Alerts sheet keeps its title, toolbar, and Close button pinned while only the alerts list scrolls.

### Changed
- The floating Add button shows on the Readlist tab only, not on Upcoming, Discover, or Authors.
- Authors: a **Followed only** person-check toggle in the filter row (on by default) switches the header search between filtering followed authors as you type and searching all authors online. With it off, search results show each author's details with a **Follow** / **Following** button.
- Tapping a followed author opens a sheet with that author's upcoming books (this year or later), or their latest books if none are upcoming, instead of jumping straight to one book's card. The sheet uses the followed authors' works already loaded, and asks for that one author's works only when they aren't loaded. Opening the sheet still clears the author's **New** badge.
- A book's details show the star rating and notes only once the book is marked **Finished**. Unmarking Finished hides them without deleting the saved rating or notes.
- Service worker shell `loft-shell-v27`.

## [0.10.0] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.0, so the menu backup buttons read Export and Import.
### Added
- Read Next random pick (#157): while the Read Next panel on the Readlist tab is open and its ideas have loaded, a small die button beside the heading opens one of the loaded ideas at random in its usual book details. Tap it again for another pick. It doesn't reload or change the ideas and makes no relay calls. Service worker shell `loft-shell-v24`.

### Changed
- Open Library JSON lookups (search, author search, weekly Popular, recent and followed-author works, book details, ISBN lookups) go through the Horse Pocket relay at `relay.horsepocket.com/openlibrary/...`, so Open Library sees the relay instead of each user's address (#259). Covers stay direct. The CSP `connect-src` allows the relay instead of `openlibrary.org`. The daily collector still reads Open Library directly. Service worker shell `loft-shell-v23`.
- Help no longer mentions Achievements, so they stay a surprise behind the locked menu entry (#327).
- Barcode scanning is camera only, like Shed (#346): removed the photo picker and the camera-app fallback, and the Scan barcode button is now an icon-only button beside the ISBN, hidden when no live camera is available. The camera check is the shared `useCameraAccess` from `@hp/shared` 0.24.0. Help's Add a book tip names the scan icon.

### Changed
- Aligned Loft UI with shared Horse Pocket patterns: updated Readlist/Upcoming search placeholders ("Search Readlist", "Search upcoming"), changed Upcoming status line to "Updated <date>", switched Readlist Add to the shared floating Add button, pinned Cancel/Add at the bottom of the Add book sheet, aligned copy icon buttons and spacing/typography, and upgraded `@hp/shared` to 0.23.0 (#263, #264, #231).
- Updated shared and Loft in-app wording (About intro, first-visit notice, Help intro + GitHub Discussions link + on-device photos line, menu data/storage lines, trimmed Discover/scan/Read Next source mentions, removed Open Library and Lucide credits) and upgraded `@hp/shared` to 0.22.0 (#240, #243, #214).

### Fixed
- Two open tabs no longer lose each other's view choices (#152). The `view` store keeps one record per tab's choices and one for the Finished eye instead of one document (the old document is moved once, checked first), so two tabs changing different choices keep both, and a tab reloads when another tab saves.

## [0.9.0] - 2026-12-17

### Added

- Followed-author alerts (#331): the header bell (with an unread count, or grayed out and crossed out when alerts are Off) opens the shared Alerts sheet from `@hp/shared` 0.21.0. The sheet has the backward range (Off, Past day, Past week, Past month, Past year; default Past week), Refresh, Mark all read, Mark all unread, Clear read, and the notify button while notification permission hasn't been asked. Alerts are works by followed authors whose Open Library `last_modified_i` is in the range. Deleted alerts (trash icon or Clear read) stay gone on Refresh, and listed alerts keep their read state. Alert items, the range, and deleted alert IDs are device-local, not in backups, and cleared by Reset app data. Help has Bell, Alerts range, and Pop-up notifications entries. Service worker shell cache `loft-shell-v17` to `loft-shell-v18`.

### Changed

- `@hp/shared` 0.19.0 to 0.21.0.
- Allowing notifications no longer shows a toast. New-book alert pop-ups and toasts drop “or updated on Open Library”. The Help pop-up notifications line no longer says in-app alerts always work under the bell.

- The header **Install** button is removed; Install stays in the side menu (#330). Service worker shell cache `loft-shell-v16` to `loft-shell-v17`.

## [0.8.3] - 2026-12-16

### Added

- `licenses.txt` in the build with the license notices of the bundled packages (`@hp/shared` 0.19.0 `licenseNotices`, #248). Nothing in the app links to it. Service worker shell cache `loft-shell-v15` to `loft-shell-v16`.
