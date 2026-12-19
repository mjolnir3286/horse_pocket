# Changelog

All notable changes to Bleat are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- The microphone in Add/Edit Note now dictates straight into the note field instead of switching to the Voice tab. It shows a compact progress ring while the speech model downloads or gets ready, turns into a stop button with the mic-level glow while listening, and shows a short message if the microphone or model fails. Save while listening finishes transcribing first, so the last words are kept (#329).
- Bleat gets eight local, one-time achievements from the shared achievements module (Jotted Down, First Words, Keep Talking, Tape Deck, Tagged, Tag Manager, Word Search, Narrowed Down), with the locked menu entry, quiet toast and toast setting. The `bleat_data` database moves to version 2 for the shared `achievements` store. Achievements aren't in backups, and Reset clears them.

### Changed

- Help no longer mentions Achievements, so they stay a surprise behind the locked menu entry (#327).
- Upgraded `@hp/shared` to 0.24.0, so About no longer links to the retired Data Collection page (#261).

### Changed
- Aligned Bleat UI with shared Horse Pocket patterns: switched NoteForm Delete to the shared red trash icon (`TrashDeleteButton`), inherited pinned bottom Cancel/Save actions and shared layout styles, and upgraded `@hp/shared` to 0.23.0 (#264, #231).
- Updated shared in-app wording (About dev notice, first-visit notice, Help intro + GitHub Discussions link, menu data/storage lines, removed Lucide credit) and upgraded `@hp/shared` to 0.22.0 (#240, #214).

## [0.1.3] - 2026-12-17

### Changed

- The header **Install** button is removed; Install stays in the side menu (#330). Service worker shell cache `bleat-shell-v3` to `bleat-shell-v4`.

## [0.1.2] - 2026-12-17
