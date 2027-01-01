# Changelog

All notable changes to the Horse Pocket portal are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.12.6] - 2027-01-01

### Changed

- Added ESLint for TypeScript (`npm run lint`).

## [0.12.5] - 2027-01-01

### Changed

- Every app tile links straight to the app's subdomain, `https://<app>.horsepocket.com/` (#228).
- The portal build includes `_redirects`, which sends the old `/<app>/` paths to each app's subdomain with a 301 (#228).

## [0.12.4] - 2026-12-30

### Changed

- The Terms of Use now say that calculators and reference charts are general estimates, dated 30 December 2026.

## [0.12.3] - 2026-12-28

### Changed

- Portal tiles can link to an absolute `https://` address. VibeCo Dev, Jockey, and Handkerchief tiles open their subdomains directly.

## [0.12.2] - 2026-12-24

### Changed

- The Portal header on the home page and the FAQ and legal pages shows the new struck-coin `favicon.svg` icon instead of the old octagonal horse head.
- On the home page, tapping the header coin flips it to the tails side, then back to heads after a short pause.

## [0.12.1] - 2026-12-24

### Changed

- New Portal icon: the horse head as the heads side of a struck coin, in Jockey's rounded squircle style with a dark gradient background and a metallic rim. The app tiles show each app's new icon from its `favicon.svg` (Jockey and Pffft! unchanged).

## [0.12.0] - 2026-12-20

### Added
- Sift gets a Portal tile from its own `portal.json` and `favicon.svg`, and the "What is Horse Pocket?" FAQ names it (#386).

### Changed
- The Sift tile uses Sift's new icon, a vertical half loaf of bread and half fish with small wheat stalks along the bottom.

## [0.11.0] - 2026-12-20

### Added
- Tencryption gets a Portal tile from its own `portal.json` and `favicon.svg`, and the "What is Horse Pocket?" FAQ names it (#20).

## [0.10.0] - 2026-12-19

### Added
- Pffft! gets a Portal tile from its own `portal.json` and `favicon.svg`, and the "What is Horse Pocket?" FAQ names it (#337).

## [0.9.0] - 2026-12-19

### Added
- Portal customization: a pencil **Edit** button above the app grid opens edit mode to switch between **Normal** and **Compact** (icon-only) tiles, drag tiles to reorder (mouse/touch pointer drag and keyboard Arrow keys, locked to edit mode so normal browsing and mobile long-press menus are unaffected), **Reset** both order and size, and **Save** or **Cancel** from a pinned bottom action bar. Custom order (keyed by app `id`) and tile size save locally in `localStorage`, and newly added apps append at the end in alphabetical order (#333).

### Changed
- Consolidated Terms of Use and Privacy Policy into app- and platform-agnostic documents (dated 19 December 2026) with GitHub Issues and Discussions links, and retired the standalone Data Collection page (`/data/`) and its Portal/FAQ links (#261).
- Default Portal tile order is now alphabetical by app name (`Bleat`, `Couch`, `Loft`, `Shed`, `Stall`, `Turn`, `Wad`); removed manual `order` numbers from `portal.json` (#333).
- Updated home intro, Shed/Turn/Stall tile blurbs, footer wording, first-visit notice, home meta description, and camera FAQ wording (#241).
- App tiles are built from each app's own `portal.json` and `public/favicon.svg`, found at build time, so a new app folder with both files gets a tile without editing the Portal. The hardcoded app list, the copied `couch-icon.png`, `loft-icon.png`, and `wad-icon.png`, and the pasted inline SVG icons are removed. Every tile now shows the app's `favicon.svg` as a hashed file, so Shed, Turn, Stall, and Bleat match their favicons (#341).
- CI rebuilds the Portal, and its deploy cache key changes, when any app's `portal.json` or `public/favicon.svg` changes or an app is added or removed in `.github/ci-apps.json` (#341).

## [0.8.1] - 2026-12-18

### Changed

- The Wad tile uses Wad's new icon, a stack of bills with a curled top bill in money green.

## [0.8.0] - 2026-12-17

### Added

- Bleat tile (notes you type or speak, #154), with its violet icon drawn inline, and Bleat in the FAQ's app list. The tile and FAQ use Kale's wording, "Notes from text or voice".

### Changed

- The Turn and Stall tiles use the apps' new icon colors: bold red/coral for Turn and muted green for Stall.

## [0.7.1] - 2026-12-13

### Changed

- The Data Collection page's Stall entry says events you add to a calendar app are kept by that app, under its own privacy terms.

## [0.7.0] - 2026-12-13

### Added

- A Stall tile (things coming up, with Add to calendar, #156), with its icon (a small stable) drawn in SVG in the horse-mark colors like Shed's and Turn's. Stall is added to the page description, the FAQ, and the Privacy, Terms and Data Collection pages, whose date is now 13 December 2026.

## [0.6.0] - 2026-12-10

### Added

- A Turn tile (dice roller and wheel spinner, #158), with its icon (a d20 showing its 2 face) drawn in SVG in the horse-mark colors like Shed's. Turn is added to the page description, the FAQ, and the Privacy, Terms and Data Collection pages, whose date is now 10 December 2026.

## [0.5.0] - 2026-12-09

### Added

- A short FAQ page at `/faq/`, linked from the portal footer next to the legal pages. It answers common questions (what Horse Pocket is, cost, where data is saved, installing, backups and moving to another device, help and reporting issues) and holds the troubleshooting text that #172 moves out of the apps: blocked saved data (private browsing), clearing app data, camera and notification permissions, and Shed's first-scan download (#172).

### Changed

- Neutral wording (#172): the home page intro and meta description, the footer line, and the Privacy, Terms and Data Collection pages no longer say "browser", "web apps", "this site" or "local-only". The relay is called "the Horse Pocket relay, a small service that passes requests along", and the relay section on the Data Collection page uses the agreed privacy sentence. Storage key names, "GitHub Pages" and "Cloudflare Worker" are gone from user-facing legal text. The portal's shared pin stays at 0.1.0.

## [0.4.3] - 2026-12-09

### Changed

- Privacy and Data Collection: Shed's food search and barcode lookup send only the words you type or the barcode number, through Horse Pocket's relay, to USDA FoodData Central. The relay is described as serving Couch's TMDB lookups and Shed's USDA lookups, and USDA FoodData Central is listed with the third-party services (#40).

## [0.4.2] - 2026-12-05

### Changed

- Legal page: Couch's Upcoming list is built from TVmaze data only, so the mention of public RSS feeds and RSS publishers is removed (#169).

## [0.4.1] - 2026-12-05

### Removed

- The moving-to-horsepocket.com notice and its styles (#162). It was already hidden on the new address.

## [0.4.0] - 2026-12-05

### Changed

- The portal is served from the root of horsepocket.com instead of `/horse_pocket/`. The Vite base is `/`, and the legal page links and the "hosted at" line in the Data and Privacy text use the new address. The footer says "Open source on GitHub" instead of "Made by Kale G." (#162, #160).

## [0.3.4] - 2026-12-05

### Added

- A temporary message on the home page says Horse Pocket is moving to horsepocket.com at 9:00 pm EST on 4 Dec 2026, that saved data does not move with it, and to download a backup from each app's menu (#162). The portal has no service worker and holds no data.

## [0.3.3] - 2026-12-04

### Changed

- The footer credit now says "Built with help from AI tools.", matching the other apps, instead of naming one tool.

## [0.3.2] - 2026-12-02

### Changed

- Portal 0.3.2. Privacy and Data Collection say Loft's Readlist has Finished marks, and that Loft looks up a valid ISBN typed in its add card on Open Library (#108).

## [0.3.1] - 2026-12-02

### Changed

- Privacy and Data Collection note that Loft's shared Upcoming list and weekly Popular list are published with the site, and Open Library is asked when that file is missing or out of date (#98).

## [0.3.0] - 2026-12-02

### Added

- Loft tile, icon, and legal-page notes for the new book app (#19).

### Changed

- Privacy and Data Collection name Loft's on-device storage keys and the
  Open Library and Internet Archive hosts used for catalog requests and
  covers (#19).

## [0.2.1] - 2026-12-02

### Changed

- Capitalized Wad in the legal pages and page description, and dropped the CSV
  wording now that Wad exports and imports backups only (#58).
## [0.2.0] - 2026-11-30

### Added

- Terms of Use, Privacy Policy, and Data Collection pages, linked from the
  footer, plus a first-visit notice on the portal only (#47).
- Pins `@hp/shared` 0.1.0.

## [0.1.0]

Current version when this changelog was added.
