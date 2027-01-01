# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.11.6] - 2027-01-01

### Changed

- Added ESLint (`npm run lint`) and addressed lint errors without changing behavior.

## [0.11.5] - 2027-01-01

### Changed

- Upcoming and Discover now receive their daily lists without needing a new version of the app, and the last lists remain available offline.
- Upcoming and Discover fetch their daily lists from the relay at runtime instead of a bundled file (#228). The service worker tries the network first and keeps the last successful response for offline use. Service worker shell cache `loft-shell-v39` to `loft-shell-v40`.
- The daily refresh script is now `npm run refresh-daily-lists` (`daily-lists/refreshDailyLists.ts`), with previous and output paths passed as arguments.


## [0.11.4] - 2026-12-24

### Changed

- Warm tan accent, matching the app icon: `#d8b48c` in dark mode with dark text on accent fills, `#7a5636` in light mode.
- The Lists manager from the side menu keeps the app header, menu button, and tabs visible (shared 0.34.0).
- Service worker shell cache `loft-shell-v38` to `loft-shell-v39`.

- New app icon: the same artwork in Jockey's rounded squircle style, with a dark gradient background, a subtle metallic rim and shaded depth. The PNG icons are rendered from the new `favicon.svg`: the 192/512 icons are transparent outside the squircle, and the maskable and apple-touch icons fill the square with the background and a slightly smaller glyph. Service worker shell cache `loft-shell-v37` to `loft-shell-v38`.

## [0.11.3] - 2026-12-24

### Changed
- Moved to `@hp/shared` 0.33.3.
- Lists: Share in a list's ... menu and the Share icon in an opened list open the share sheet directly, or save the file where sharing files isn't supported. Save file is a separate item in the ... menu and a separate icon in the opened list. The Save file / Share panel is gone, so lists no longer move down and the panel no longer stays open when Lists is reopened.
- Service worker shell cache `loft-shell-v36` to `loft-shell-v37`.

## [0.11.2] - 2026-12-23

### Changed
- Moved to `@hp/shared` 0.33.1.
- Achievements: the line at the top of the Achievements screen is gone.
- Service worker shell cache `loft-shell-v35` to `loft-shell-v36`.

## [0.11.1] - 2026-12-23

### Fixed
- Moved to `@hp/shared` 0.32.1.
- On a book card, **Add to...** and **Remove from...** in the ellipsis menu now open the list picker on top of the card instead of behind it, so a list can be picked without closing the card first. Choosing lists and tapping Done returns to the book card (#444).
- Service worker shell cache `loft-shell-v34` to `loft-shell-v35`.

## [0.11.0] - 2026-12-23

### Added
- Custom lists (#444): Lists in the menu opens full screen, with tappable list rows and a ⋮ menu (Rename, Share, Delete). Tapping a list shows its books full screen, with the list name, Pencil, Share, and X in the pinned header. A list can be shared and imported on its own; importing adds to the list and the Readlist without replacing anything.
- The Readlist tab picks a list from a compact dropdown, with **Readlist** as the first choice. The dropdown is hidden until there is a custom list.
- Every book on Upcoming, Discover, Readlist, Read Next, and an author's books has one ⋮ menu: Add to Readlist (when it isn't saved), Add to..., Remove from... (when it is saved), and Mark finished or unfinished.
- Touch and hold a book on the Readlist, on Discover (Popular and search results), or in a list to select several, then mark them finished or unfinished, add them to a list, or remove them, with Undo.

### Changed
- Moved to `@hp/shared` 0.31.3.
- A book's details show the ⋮ menu, the Finished button, and the X together at the top right, and no longer have a button bar at the bottom (#444).
- The Readlist and Authors tabs in the bottom navigation no longer show count badges (#444).
- Full backups include custom lists. The database moves to version 3 to add the lists store, keeping saved books, followed authors, and settings.
- Service worker shell cache `loft-shell-v33` to `loft-shell-v34`.

## [0.10.8] - 2026-12-22

### Changed
- Backup file names are now `hp-<app>-YYYY-MM-DD.json` (or `.encrypted.json`), with `@hp/shared` 0.29.2.

## [0.10.7] - 2026-12-22

### Changed

- The build can also target `loft.horsepocket.com` (subdomain move, #228). The app at `/loft/` works as before.

## [0.10.6] - 2026-12-22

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


## [0.8.2] - 2026-12-16

### Fixed

- Phones: after swiping sideways on the bottom tab bar to change tabs, the next tap on a tab now selects it (`@hp/shared` 0.18.0, #295). Service worker shell cache `loft-shell-v14` to `loft-shell-v15`.

## [0.8.1] - 2026-12-16

### Changed

- Pinned top title bar (`@hp/shared` 0.17.0, #286): the title bar with the menu and the link back to Horse Pocket stays at the top while the page scrolls. The header search moved from inside the header into a `.header-below` block right after it, so on phones it scrolls away under the pinned title bar. Service worker shell cache `loft-shell-v13` to `loft-shell-v14`.
- Moved to `@hp/shared` 0.16.0 (#264). Sheets no longer have a close X. Book details close with the bottom **Close** button. The Add book card and the Remove confirm keep their own buttons (Cancel; Remove and Keep), with the shared bottom button left off (`showDismissButton={false}`) instead of hidden by CSS, so each sheet has one way to back out. Escape and a tap outside still close a sheet.
- Service worker shell cache bumped to `loft-shell-v13`.

## [0.8.0] - 2026-12-10

### Added

- Local achievements from the shared module (#126, #49), using the nine achievements Kale approved: Book Hunt (first Discover search), On the List (first book added to the Readlist), Page Turner (first book finished), Scan & Shelve (first book added by barcode), Followed! (first author followed), Five Stars (first rating given), Margin Notes (first note saved), What's Next (Read Next opened), and Bookworm (10 books finished). The menu's Achievements entry stays locked until the first one is earned; the list shows earned ones with a gold trophy and keeps the rest hidden. A small toast shows when one is earned, and the list has a setting to turn it off. Achievements are saved on this device in their own `achievements` store, are not in backups, and Reset clears them. Existing users start with nothing earned: nothing is awarded on load or on import.

### Changed

- Moved to `@hp/shared` 0.15.0 (from 0.14.0), for the achievements module. 0.15.0 only adds a fair random pick and `DieIcon`, so nothing else changes for Loft.
- Loft's database version is 2, which adds the `achievements` store and keeps existing data.
- Service worker cache bumped to `loft-shell-v12`.

## [0.7.0] - 2026-12-09

### Added

- Header **Install** button, the same block Wad and Shed use (`secondary-btn pill-btn` with the Download icon), shown only when Loft isn't installed (#175 item 1). The menu entry still works.
- Tab number badges from the shared `TabBar` (#175 item 2): Upcoming counts releases by authors you follow from last year onward, Readlist counts the books on the list, Authors counts the authors you follow, and Discover has none. Above 99 shows "99+". Help explains them. At start the followed authors' works are read from the 6-hour Open Library cache only, with no network request; otherwise the existing lazy fetch (Authors tab, Followed authors filter) loads them and the badge shows once they are loaded (`src/lib/cachedFollowed.ts`, tested). A lazy load that failed is tried again the next time that tab or filter is opened.

### Changed

- Moved to `@hp/shared` 0.14.0 (from 0.13.0), which brings the platform-neutral shared text (#172), the icon-only search button on every tab (#175 item 3), the "Data" menu heading (#175 item 10), no shared library version in About (#175 item 7), and `installName`.
- The menu's Install entry reads "Install Loft from Horse Pocket" (`installName={SITE.fullName}`, #160).
- Neutral wording (#172): the menu's data note and Help's "Your data" line say "Clearing app data erases …" instead of "Clearing browser data". The add card's camera-denied message no longer says "this site" or "your browser settings", and the no-scan hint says "Scanning isn’t available."
- About: the long Open Library note and the second disclaimer at the bottom are removed; the credit line "Book data and covers: Open Library (Internet Archive)" stays (#175 item 6). Open Library's data is public domain / CC0 and asks for no credit, so nothing required is lost. The "may be incomplete" point stays in Help under Catalog.
- Help is regrouped to match Couch's format (Tabs, Tips, Symbols and terms) and shortened (#175 item 8).
- Service worker cache bumped to `loft-shell-v11`.

## [0.6.0] - 2026-12-09

### Added

- Scan a book's ISBN barcode to add it (#104). **Scan barcode** at the top of the Readlist's add card opens the shared barcode camera (`BarcodeCameraScanner`, with a Loft glare hint and camera-problem words that offer typing the ISBN). The photo is read by the shared reader (`readBarcodes`, EAN-13 only) and only an EAN-13 that starts 978 or 979 with a good check digit is accepted (`src/lib/isbnScan.ts`, `src/lib/barcode.ts`). The ISBN goes through the same Open Library lookup as a typed one (paced, remembered for the session). A match shows on a confirm card, with its cover, authors and year, a **To Read / Read** picker (To Read adds it to the Readlist, Read adds it already finished), and **Add**, **Not this book** and **Cancel**. It also says when the book is already on the Readlist. With no match, or when the lookup fails, the form keeps the scanned ISBN and offers **Search by title** (which goes to Discover) and manual entry.
- Fallbacks: with no `BarcodeDetector` there is no Scan button, and the ISBN field says to type it. With no live camera API, or after the camera is refused or missing, Scan barcode opens the phone's camera app (`capture`) and the camera dialog offers choosing a photo. A photo with no barcode, or with an EAN-13 that is not a book (not 978 or 979, or a bad check digit), says so and offers typing the ISBN.
- Tests for the ISBN barcode rules and the fallback choices (`src/lib/isbnScan.test.ts`).
- Review fix (#204): **Not this book** on the scanned confirm card now fills the empty Title, Author and Year fields from the remembered lookup, so they can be edited; anything already typed is kept (`fillEmptyFields` in `src/lib/isbnScan.ts`, tested).

### Changed

- Moved to `@hp/shared` 0.13.0 (from 0.10.0). This brings the Your Data menu's **Protect with a password** checkbox (#56), the barcode reader and camera preset, and `camera.css`. The password checkbox is the shared menu's, and the encrypted file format is unchanged.
- Achievements (shared 0.12.0) stay off: Loft does not add `ACHIEVEMENTS_STORE`, so the `loft_data` database keeps its version (no `version` option, so 1) and its stores. Turning them on later (#126) needs an `ACHIEVEMENTS_STORE` entry and a `version` bump.
- CSP: unchanged. The camera view and the photo need no new rule, and no new host (checked for violations in headless Chrome with a fake camera). Service worker cache bumped to `loft-shell-v10`.

## [0.5.2] - 2026-12-09

### Changed

- Header: a small muted "from Horse Pocket" line sits under the app name, at every width. The About title and the install texts say "<App> from Horse Pocket". The menu's "Install <App>" entry comes from the shared package and is unchanged for now (#160). Service worker cache bumped to `loft-shell-v9`.

## [0.5.1] - 2026-12-05

### Changed

- Moved to `@hp/shared` 0.10.0, which no longer carries the moving notice. The service worker cache is bumped to `loft-shell-v8`.

### Removed

- The moving-to-horsepocket.com notice (#162). It was already hidden on the new address.

## [0.5.0] - 2026-12-05

### Changed

- Loft is served from `/loft/` on horsepocket.com instead of `/horse_pocket/loft/`. The Vite base, the manifest paths, and `BASE_PATH` follow, and the service worker cache is bumped to `loft-shell-v7` (#162). The app is named "Loft from Horse Pocket" in the install name and page title, and About says "Made by Horse Pocket" (#160).

## [0.4.1] - 2026-12-05

### Added

- A temporary message says Horse Pocket is moving to horsepocket.com at 9:00 pm EST on 4 Dec 2026 and that saved data does not move with it, with a Download backup button. On `@hp/shared` 0.9.0 (#162).

### Fixed

- The service worker fetches pages without the browser's HTTP cache and never stores a redirected response, so a permanent redirect can't stick after the address it points to is removed. Install skips any file that arrives through a redirect (#162).

## [0.4.0] - 2026-12-04

### Changed

- When the browser refuses to save, a message at the bottom says so and stays until a save works. It offers a Download backup button. It replaces the short pop-up. The menu's Your Data section shows how much browser storage is used and warns when it is nearly full. On `@hp/shared` 0.7.0 (#140).
- Loft saves your Readlist, followed authors, and sort and filter choices in its own browser database (IndexedDB) instead of `localStorage`, so they no longer share the 5 MB limit with the other apps. The first start moves your saved data across once, shows a short loading screen, and then removes the old copy. If the move or the browser's database fails, Loft says so instead of starting empty. The Open Library cache stays in `localStorage`. Backups work as before, and Reset app data also deletes the database. The Readlist loads back newest added first and followed authors in the order you followed them. On `@hp/shared` 0.8.0, with the service worker cache bumped to `loft-shell-v5` (#140).

### Removed

- Reading data from Loft 0.2 (version 1: To Read and Read shelves, the old saved view fields, and the older per-app backup file). Backups made before data version 2 are refused with a message. Version 2 data and backups are unaffected.

## [0.3.0] - 2026-12-02

Loft 0.3.0: Loft works and looks like Couch, for books (#108).

### Added

- Readlist and Finished markers on every book, like Couch's Watchlist bookmark and Watched check. They are separate: the bookmark adds or removes a book, and marking a book Finished also puts it on the Readlist.
- A Finished eye in the filter row on the Readlist, Discover, and Upcoming, like Couch's Hide watched. Finished books are hidden by default, and the choice is saved.
- A **+** button at the top of the Readlist, in Shed's style, opens **Add a Book by Title or ISBN#** with ISBN, Title, Author, and Published Year, Readlist and Finished markers, and Add and Cancel.
- ISBN check on the add card: ISBN-10 and ISBN-13 check digits, with hyphens, spaces, and X allowed. A valid ISBN is saved on books you enter. It is looked up on Open Library once, after a pause in typing or on blur, to fill an empty title, author, and year. Lookups use the paced queue, can be aborted, are remembered for the session, and are cached for seven days.
- Header search from `@hp/shared` 0.4.0. On the Readlist, Upcoming, and Authors it filters the list as you type. On Discover it searches Open Library when submitted.
- Upcoming has a **Readlist only** bookmark toggle, like Couch's Watchlist only.

### Changed

- Loft moves from `@hp/shared` 0.3.0 to 0.4.0 and uses its `HeaderSearch`, `FilterChips`, `SortSelect`, `ListControls`, `EmptyMatches`, and `applyListQuery`.
- Saved data is version 2. Each Readlist book has a Finished marker instead of a To Read or Read shelf. Saved books are migrated in place under `loft_library_v1` on first load: To Read becomes Readlist only, and Read becomes Readlist plus Finished, keeping when it was read. Older backups import the same way. Saved views are mapped to the new controls.
- Turning a book's Readlist marker off removes it. When it has a rating or notes, Loft asks first. The **Remove from Readlist** button at the bottom of the book card is gone.
- Toasts use marker wording, such as "Added “Dune” to your Readlist." and "Marked “Dune” finished.", instead of "Added to To Read." and "Added to Read."
- Readlist chips are All, Followed authors, and Rated. Readlist sorts are Recently added, Title, Author, Newest, Oldest, Your rating, and Recently finished.
- Upcoming chips are All, Followed authors, and Series, with the sort menu, the Finished eye, and Readlist only beside them.
- Discover's chips choose where to search (All, Title, Author). Results have a sort menu. The Popular row is now **Popular this week**.
- On the book card, a small follow icon sits right after each author's name (person-plus to follow, person-check when following, with its own label and a toast). The author copy icon sits right after the names instead of at the far edge. Readlist and Finished buttons replace the shelf switch. Rating and notes stay.
- Read Next is based on Finished books.
- Service worker caches are `loft-shell-v3` and `loft-assets-v2`.

### Removed

- The Filters panel: the format, minimum rating, and author filters, and Hide books on my Readlist. The header search finds an author, **Rated** replaces the minimum rating, and the Finished eye and Readlist only replace Hide books on my Readlist. Open Library's format data was too sparse to filter on reliably.

## [0.2.0] - 2026-12-02

### Added

- The daily collector writes `public/data/open-library-lists.json` (recent books and the weekly Popular list). Loft reads that file first. Search, author pages, followed-author works, and book details stay live. A list older than seven days, or a file that is missing or unreadable, falls back to Open Library (#98).

### Changed

- Service worker shell cache is `loft-shell-v2`. The daily lists file has its own cache (`loft-lists-v1`) and is rechecked within six hours, so a new collect is not stuck in the shell (#98).
- Discover's Popular row is the weekly list only. The Daily and Monthly choices are gone. A saved view that still names a period is ignored, and the weekly list is shown (#98).
- A book's Open Library description starts closed. Tap Description to read the full text (#103).
- Copy icons beside the title and the author replace the Copy title and author button. The title icon copies the title. The author icon copies every author (#103).
- Discover no longer has Add a book yourself. That link stays on the Readlist, and the book is saved there (#104).

## [0.1.0] - 2026-12-02

### Fixed

- A shared Open Library request no longer takes the first caller's abort. It is stopped only when every caller waiting on it has aborted (#97).
- The Open Library cache is capped at about 500 KB, oldest first. A failed Readlist, follows, or view save clears the cache and retries once, then shows a message (#97).

### Added

- First Loft build (#19), from `templates/app` on `@hp/shared` 0.3.0.
- Four tabs: Upcoming, Discover, Readlist, and Authors.
- Discover: search on submit (All / Title / Author, ISBN), author lookup with Follow, the Popular row
  (Daily / Weekly / Monthly), manual add, and sort and filter.
- Readlist: To Read and Read shelves, rating, notes, Read Next, and sort and filter.
- Authors: followed authors with a New badge for new releases.
- Upcoming: recent and newly listed books, with Followed authors only, series only, and hide-on-Readlist filters.
- Book details with Copy title and author.
- Backup, Reset app data, legal notice, Help, About, and the rocking chair icon (SVG favicon plus 192/512, maskable, and apple-touch PNGs).
- CSP `img-src` also allows `https://archive.org` and `https://*.us.archive.org`, so covers that redirect from Open Library can load (#19).
