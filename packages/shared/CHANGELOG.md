# Changelog

All notable changes to `@hp/shared` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

Released snapshots live in `published/<version>/` and are tagged `shared-v<version>`.
Apps pin a snapshot with a `file:` dependency and may stay on an older version
until they are ready to upgrade. Breaking changes require a major bump.

## [Unreleased]

### Added

- `ModalSheet` takes an optional `titleAside` rendered immediately after the title. Omitting it leaves the header markup as it was. The `0.3.0` snapshot includes this so an app can use it without a new shared release (#103).

## [0.3.0] - 2026-12-01

### Added

- `@hp/shared/vite`: `helpMd` plugin and `parseHelp`. An app keeps its in-app Help in a
  `HELP.md` and imports it as `virtual:hp-help` (data only, no HTML). The build fails on raw
  HTML, an item without a label, a missing intro, a duplicate title or label, or an unknown
  icon name (#72).
- `ui`: `resolveHelp` turns that data and an icon map into the props `HelpSheet` takes, and
  shows `` `inline code` `` as code.
- `@hp/shared/virtual-help`: types for `virtual:hp-help`.

### Changed

- `HelpItem.text` is a `ReactNode` instead of a `string`. Existing string values still work.
- `@hp/shared/vite` now points at `src/vite/index.mjs`, which exports `securityMeta` and `helpMd`.

## [0.2.0] - 2026-11-30

Shared code for the apps (not the portal). No app has adopted it yet (#23).

### Added

- `core`: `readStorage`/`writeStorage`, `createResetPlan` and `resetAppData`,
  `safeHttpUrl`, `assetUrl`.
- `core`: backups. One `horse-pocket-backup` file format with a section per app,
  legacy single-app files still read, a 5 MB cap, unsafe-key rejection, and optional
  password protection (PBKDF2 + AES-GCM) (#52, #53).
- `web`: `downloadTextFile`, `readBackupFile`, `registerServiceWorker`.
- `ui`: `useFocusTrap`, `useMediaQuery`, `useInstallPrompt`, `useTabSwipe`, and the
  `ModalSheet`, `HelpSheet`, `AboutSheet`, `SideMenu`, `TabBar`, and `LegalNotice`
  components.
- `styles/theme.css` and `styles/chrome.css`: tokens and app chrome.
- `@hp/shared/vite`: `securityMeta` plugin (CSP and referrer meta tags).
- Tests (`npm test`) and `npm run typecheck`.

### Changed

- The legal notice is per app. Each app stores `<app>_legal_ack_v1`, Reset app data
  clears it, and it is never in a backup. The notice must be answered; Escape and
  clicks outside do not dismiss it. A new `LEGAL_TERMS_VERSION` asks again.
- About credits default to "Built with help from AI tools."
- The snapshot script copies the full `exports` map and peer dependencies.

### Removed

- `mountLegalNotice` and `LEGAL_ACK_KEY` (portal-only, `hp_legal_ack_v1`). The
  portal does not use shared. The 0.1.0 snapshot is unchanged.

## [0.1.0] - 2026-11-28

### Added

- Package scaffold and legal-page helpers (`legalPageUrl`, first-visit notice
  for the portal) (#47).
