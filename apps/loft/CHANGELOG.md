# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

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
