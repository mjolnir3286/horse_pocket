# Changelog

All notable changes to Couch are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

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
