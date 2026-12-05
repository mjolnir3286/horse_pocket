# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- The base path, `BASE_PATH`, and manifest paths start from `/my-app/` instead of `/horse_pocket/my-app/`, because the site is served from the root of horsepocket.com (#162).

### Added

- Starter shell from `templates/app`, pinned to `@hp/shared` 0.8.0, with saved data in the app's own IndexedDB database (#140).
- `HELP.md`, built into the Help sheet by the shared `helpMd` plugin (#72).

### Fixed

- `tsconfig.json` no longer sets `baseUrl`, which TypeScript 7 rejects, so `npm run build` works.
