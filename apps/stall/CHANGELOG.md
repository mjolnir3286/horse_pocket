# Changelog

All notable changes to Stall are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- Removed styles that duplicated `@hp/shared`; nothing looks different.
- Service worker shell cache `stall-shell-v27` to `stall-shell-v28`.

## [0.5.6] - 2026-12-21

### Changed
- Upgraded `@hp/shared` to 0.29.1, so the side menu's Reset confirm bar says "All your data will be cleared. Are you sure?", and dropped the `resetDescription` it no longer shows.
- Service worker shell cache `stall-shell-v26` to `stall-shell-v27`.

## [0.5.5] - 2026-12-21

- Upgraded `@hp/shared` to 0.28.0 (#417, #419). The header, search bar and tab bar use the shared `AppChrome`, and the event color picker is the shared `ColorSelect`.
- Deleting an event (from the edit form or a History row), deleting an alert, and Clear read alerts show an Undo toast with a slim countdown bar. Undo puts the event back with its alerts, or the alerts back and lets checks list them again.
- The side menu's Reset app data uses the shared toast-style confirm bar.
- Service worker shell cache `stall-shell-v25` to `stall-shell-v26`.

## [0.5.4] - 2026-12-21

- Add event and Edit event pick the event color with a compact color dropdown like Bleat's tag color picker, instead of a row of color circles. The colors are the same.
- Service worker shell cache `stall-shell-v24` to `stall-shell-v25`.

## [0.5.3] - 2026-12-21

### Changed

- Upgraded `@hp/shared` to 0.27.0 (#404).
- The event form is a full-screen view with a pinned top-left `←` and Delete / Cancel / Save (or Cancel / Add event) pinned at the bottom.
- The Add to calendar sheet uses the pinned top-right circle `X`, and its bottom Close button is gone.
- Search is the shared header search bar on both Upcoming and History.
- Past events on History can no longer be opened for editing. Each History row has a trash icon to delete the event.
- Removed Stall's own sheet header pinning CSS, which the shared components now handle.
- Service worker shell cache `stall-shell-v23` to `stall-shell-v24`.

## [0.5.2] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.2, so Export can offer Save file or Share on devices that can share files.

## [0.5.1] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.1, so the Alerts sheet keeps its title, toolbar, and Close button pinned while only the alerts list scrolls.

## [0.5.0] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.0, so the menu backup buttons read Export and Import.
### Added

- Stall gets seven local, one-time achievements from the shared achievements module (On the Docket, Like Clockwork, All Day Long, Double Take, Pencil It In, Heads Up, Track Down), with the locked menu entry, quiet toast and toast setting. The `stall_data` database moves to version 5 for the shared `achievements` store. Achievements aren't in backups, and Reset clears them.

### Changed

- Help no longer mentions Achievements, so they stay a surprise behind the locked menu entry (#327).
- Upgraded `@hp/shared` to 0.24.0, so About no longer links to the retired Data Collection page (#261).

### Changed
- Aligned Stall UI with shared Horse Pocket patterns: switched EventForm Delete to the shared red trash icon (`TrashDeleteButton`), moved pinned bottom form actions to shared `.hp-form-actions`, aligned event row Copy icon button styling, and upgraded `@hp/shared` to 0.23.0 (#264, #231).
- Updated shared and Stall in-app wording (About intro, removed About disclaimer and Lucide credit, first-visit notice, Help intro + GitHub Discussions link, menu data/storage lines) and upgraded `@hp/shared` to 0.22.0 (#240, #247, #214).

## [0.4.0] - 2026-12-17

### Added

- Shared Alerts sheet (#330, `@hp/shared` 0.21.0). The header bell opens the Alerts sheet, with an unread count badge. The sheet has the alerts range (**Off**, **Next day**, **Next week** default, **Next month**, **Next year**), a compact icon toolbar (Refresh, Mark all read, Mark all unread, Clear read, and a notify button shown only while notification permission hasn't been asked), and rows with a read/unread check mark and the trailing red trash icon. Tapping a row marks it read and opens the event. When the range is **Off**, the bell is grayed out and crossed out and checks are skipped. Checks list every event in range except alerts you deleted (row trash or **Clear read**); deleted alert IDs are saved on the device, and a listed alert you marked read stays read. Alerts for deleted or past events drop off. Alert rows are in a new `alert_items` store (database version 4). All alert state (range, alert rows, deleted alerts) stays on the device: it isn't in backups, and Reset app data clears it.

### Changed
