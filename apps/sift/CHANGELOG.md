# Changelog

All notable changes to Sift are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.3.1] - 2026-12-26

### Changed

- Daily Bread draws from 369 curated verses (up from 67), so a full leap year passes before any verse repeats. Every entry is checked against the WEB text. Service worker shell cache `sift-shell-v13` to `sift-shell-v14`.

## [0.3.0] - 2026-12-25

### Added

- Read: names of people in the Lineage list are tappable in the chapter text and open the same person card as Timeline → Lineage. Shared names such as Joseph, Jacob, Mary, James, John, Saul, and Manasseh follow the book, chapter, and nearby words; a name that could be either John offers both. Places and other people with the same name, such as Obed-Edom and Mary Magdalene, aren't linked, and neither is Israel. KJV spellings such as Elias, Esaias, and Noe are recognized. Service worker shell cache `sift-shell-v12` to `sift-shell-v13`.

## [0.2.8] - 2026-12-24

### Changed

- Gold accent, matching the app icon: `#e0a84a` in dark mode with dark text on accent fills, `#8a5a12` in light mode.
- Service worker shell cache `sift-shell-v11` to `sift-shell-v12`.

- New app icon: the same artwork in Jockey's rounded squircle style, with a dark gradient background, a subtle metallic rim and shaded depth. The PNG icons are rendered from the new `favicon.svg`: the 192/512 icons are transparent outside the squircle, and the maskable icons fill the square with the background and a slightly smaller glyph. Service worker shell cache `sift-shell-v10` to `sift-shell-v11`.

## [0.2.7] - 2026-12-23

### Changed
- Moved to `@hp/shared` 0.33.1.
- Achievements: the line at the top of the Achievements screen is gone.
- Service worker shell cache `sift-shell-v9` to `sift-shell-v10`.

### Changed
- Backup file names are now `hp-<app>-YYYY-MM-DD.json` (or `.encrypted.json`), with `@hp/shared` 0.29.2.

## [0.2.6] - 2026-12-22

### Changed

- The build can also target `sift.horsepocket.com` (subdomain move, #228). The app at `/sift/` works as before.

## [0.2.5] - 2026-12-21

### Changed
- Upgraded `@hp/shared` to 0.29.1, so the side menu's Reset confirm bar says "All your data will be cleared. Are you sure?", and dropped the `resetDescription` it no longer shows.
- Service worker shell cache `sift-shell-v8` to `sift-shell-v9`.

## [0.2.4] - 2026-12-21

- Upgraded `@hp/shared` to 0.28.0 (#417, #419). The header, the Read, Timeline and Notes search bars, and the tab bar use the shared `AppChrome`, keeping the one `header-below` for all three tabs.
- Deleting a note, removing a highlight, and removing a bookmark from the Notes tab, the note editor, or Bookmarks show an Undo toast with a slim countdown bar that puts the item back where it was.
- The side menu's Reset app data uses the shared toast-style confirm bar.
- Service worker shell cache `sift-shell-v7` to `sift-shell-v8`.

## [0.2.3] - 2026-12-21

- The header's bottom divider no longer shows above the Timeline and Notes header search bars.
- Service worker shell cache `sift-shell-v6` to `sift-shell-v7`.

## [0.2.2] - 2026-12-21

- The Timeline tab (Events and Lineage) uses the shared header search bar instead of the in-page "Person or book" filter. The Notes tab header search is hidden while there are no notes or highlights.
- Service worker shell cache `sift-shell-v5` to `sift-shell-v6`.

## [0.2.1] - 2026-12-21

- Upgraded `@hp/shared` to 0.27.0 (#404).
- The reader's `←` arrow now returns to where the chapter was opened from (Daily Bread, Read, Timeline, Notes, or Bookmarks) instead of always going to the Read contents. Back does the same.
- Timeline event and People cards are popups with the pinned top-right circle `X`.
- Bookmarks is a full-screen view with the pinned `←` arrow, a search bar, and a sort menu (Newest first, Oldest first, Bible order).
- The Read tab has the shared header search bar for searching the Bible. The search icon stays in the reader's top bar.
- The note editor is a full-screen view with the pinned `←` arrow and Delete / Cancel / Save pinned at the bottom.
- Service worker shell cache `sift-shell-v4` to `sift-shell-v5`.

## [0.2.0] - 2026-12-20

### Added

- Daily Bread ends with a small, quiet Lord's Prayer reference (Matthew 6:9–13) in the selected translation, below the
  daily verse and figure. Tapping its reference opens Matthew 6:9 in Read without moving Continue reading. Service
  worker shell cache `sift-shell-v3` to `sift-shell-v4`.

## [0.1.1] - 2026-12-20

### Changed

- The previous/next chapter navigation is now a slim bar pinned to the bottom of the screen, just above the
  tab bar on phones, instead of sitting at the end of the chapter text. Marking a chapter read stays in the
  reader's top bar with the chapter title.
- The reader's top bar (back arrow, chapter title, Search, Mark read and Bookmark) now stays pinned below the
  app header while scrolling a chapter, so Mark read is always reachable.

### Fixed

- Continue reading keeps your reading spot: opening a chapter from Daily Bread, Timeline, Bookmarks, Search or Notes
  no longer moves it. Only chapters opened in Read (contents, Continue reading, previous/next) set it, and marking
  that chapter read (or its whole book) moves it on to the next unread chapter. Service worker shell cache
  `sift-shell-v2` to `sift-shell-v3`.

## [0.1.0] - 2026-12-20

### Added

- First version of Sift, an offline Bible study app, built from `templates/app` on `@hp/shared` 0.26.0 (#386).
  Daily Bread, Read (progress, chapter pages, highlights, bookmarks, notes, search), Timeline (Events and Lineage) and
  Notes tabs; the full WEB and KJV texts, with the translation chosen in the menu. Service worker caches
  `sift-shell-v1` and `sift-data-v1`.

### Changed

- New app icon: a vertical half loaf of bread and a vertical half fish, split long-ways and separated by a clear vertical line, with small wheat stalks along the bottom, in amber in the clipped-corner frame. `favicon.svg` follows the device's light or dark mode, and the 192/512 and maskable PNG icons are rendered from it. Service worker shell cache `sift-shell-v1` to `sift-shell-v2`.
