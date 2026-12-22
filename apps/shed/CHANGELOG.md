# Changelog

All notable changes to Shed are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- Separate maskable icons in the web app manifest.
- Uses `@hp/shared` for asset URLs, new ids, and the matching view style instead of local copies.
- Service worker shell cache `shed-shell-v47` to `shed-shell-v48`.

## [0.16.8] - 2026-12-21

### Changed
- Upgraded `@hp/shared` to 0.29.1, so the side menu's Reset confirm bar says "All your data will be cleared. Are you sure?", and dropped the `resetDescription` it no longer shows.
- Service worker shell cache `shed-shell-v46` to `shed-shell-v47`.

## [0.16.7] - 2026-12-21

- Upgraded `@hp/shared` to 0.28.0 (#417, #419). The header, search bar and tab bar use the shared `AppChrome`, keeping Shed's mark and the search bar hidden on Profile.
- Deleting a log entry, a journal entry, a planned item, or a saved food, and removing the unlogged plan, show an Undo toast with a slim countdown bar that puts the items back where they were.
- The side menu's Reset app data uses the shared toast-style confirm bar.
- Service worker shell cache `shed-shell-v45` to `shed-shell-v46`.

## [0.16.6] - 2026-12-21

- + > Journal keeps the Medication / Thoughts / Note choice in the short popup card with the pinned circle X, and only the journal entry form opens full-screen. From that form, `←`, Cancel, and Back return to the type choice, and Back on the type choice returns to the Add choices (the X closes).
- Service worker shell cache `shed-shell-v44` to `shed-shell-v45`.

## [0.16.5] - 2026-12-21

### Changed

- Upgraded `@hp/shared` to 0.27.0 (#404).
- Food details, Edit food, Journal entry, Plan food (Add saved food), and the Add food and Add to journal forms are full-screen views with a pinned top-left `←` and their action buttons pinned at the bottom. Food details no longer has a bottom Close button.
- The + button's Add chooser is a popup with a pinned top-right circle `X`, and its Cancel button is gone.
- Service worker shell cache `shed-shell-v43` to `shed-shell-v44`.

## [0.16.4] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.2, so Export can offer Save file or Share on devices that can share files.

## [0.16.3] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.1.

## [0.16.2] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.0, so the menu backup buttons read Export and Import.
### Changed
- Help no longer mentions Achievements, so they stay a surprise behind the locked menu entry (#327).
- The camera check (`useCameraAccess`) now comes from `@hp/shared` 0.24.0 instead of a local copy (#346).

### Fixed
- Two open tabs no longer lose each other's profile, water settings or journal filter changes (#152). Those three stores keep one record per value instead of one document (the old documents are moved once, checked first), so two tabs changing different values keep both, and a tab reloads when another tab saves.
- Restored the Add sheet styles (food search row and icon-only buttons, saved-food and medication suggestions, food facts, add choices, brand line) that were dropped by mistake in #344.

### Changed
- Aligned Shed UI with shared Horse Pocket patterns: updated `.view-title` to shared 1.3rem/750, switched edit/details/journal form Delete buttons to the shared red trash icon (`TrashDeleteButton`), pinned Cancel/Save buttons at the bottom of form sheets via `.hp-form-actions`, and upgraded `@hp/shared` to 0.23.0 (#264, #231).
- Updated shared and Shed in-app wording (About intro and disclaimer, first-visit notice, Help intro + GitHub Discussions link + on-device photos line, menu data/storage lines, trimmed food-search note, removed Tesseract.js and Lucide credits) and upgraded `@hp/shared` to 0.22.0 (#240, #244, #214).

## [0.16.1] - 2026-12-17

### Changed

- The header **Install** button is removed; Install stays in the side menu (#330). Service worker shell cache `shed-shell-v33` to `shed-shell-v34`.

## [0.16.0] - 2026-12-16
