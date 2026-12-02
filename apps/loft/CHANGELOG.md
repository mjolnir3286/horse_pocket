# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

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
