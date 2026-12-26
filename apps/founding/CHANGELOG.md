# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.5] - 2026-12-26

### Changed

- Daily: the daily passage now draws from 374 curated passages across the library, enough for a full leap year without a repeat, and steps through them so nearby days come from different documents and authors. Service worker shell cache `founding-shell-v4` to `founding-shell-v5`.

## [0.1.4] - 2026-12-24

### Changed

- New app icon: the same artwork in Jockey's rounded squircle style, with a dark gradient background, a subtle metallic rim and shaded depth. The PNG icons are rendered from the new `favicon.svg`: the 192/512 icons are transparent outside the squircle, and the maskable and apple-touch icons fill the square with the background and a slightly smaller glyph. Service worker shell cache `founding-shell-v3` to `founding-shell-v4`.

## [0.1.3] - 2026-12-23

### Changed
- Moved to `@hp/shared` 0.33.1.
- Achievements: the line at the top of the Achievements screen is gone.
- Service worker shell cache `founding-shell-v2` to `founding-shell-v3`.

### Changed
- Backup file names are now `hp-<app>-YYYY-MM-DD.json` (or `.encrypted.json`), with `@hp/shared` 0.29.2.

## [0.1.2] - 2026-12-22

### Changed

- The build can also target `founding.horsepocket.com` (subdomain pilot, #228). The app at `/founding/` works as before.

## [0.1.1] - 2026-12-22

### Changed

- The app icon now uses the shared Horse Pocket clipped-corner frame and border, with the Liberty Bell in brass on parchment and a navy frame (brass frame on dark navy in dark mode). The PNG icons are rendered from the new `favicon.svg`. Service worker cache `founding-shell-v2`.

## [0.1.0] - 2026-12-22

### Added

- First version (#415) on `@hp/shared` 0.29.1, laid out like Sift: the founding documents and the Code of Conduct offline, a daily passage, reading progress, search, highlights, bookmarks, notes, a timeline of events and a Founders directory. Service worker caches `founding-shell-v1` and `founding-data-v1`.
