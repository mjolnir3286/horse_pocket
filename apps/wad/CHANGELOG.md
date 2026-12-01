# Changelog

All notable changes to wad are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Security

- Updated the dev dependency `cross-spawn` to clear a critical advisory (a
  Windows batch-file injection in build tooling). Nothing shipped changes
  (#76). The lockfile's own version now matches `package.json` (0.0.1).

## [0.0.1] - 2026-11-30

### Added

- Links to the Horse Pocket Terms of Use, Privacy Policy, and Data Collection
  pages in About (#47).
- Pins `@hp/shared` 0.1.0 and shows that version in About.

## [0.0.0]

Current version when this changelog was added. The package version can be
normalized when wad is rebuilt (#58).
