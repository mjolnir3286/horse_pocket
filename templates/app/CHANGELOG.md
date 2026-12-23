# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

- Upgraded `@hp/shared` to 0.31.3, which puts `ModalSheet` header actions back in the top-right corner and stops the Alerts toolbar from covering the first alert.

- Upgraded `@hp/shared` to 0.31.2, which gives `ListManagerSheet` rows a ⋮ menu and an optional full-screen view of each list.

- Upgraded `@hp/shared` to 0.31.1, which adds optional `headerActions` beside the circle X in `ModalSheet`.

- Upgraded `@hp/shared` to 0.31.0: full-screen Lists manager, list dropdown, ellipsis `ActionMenu`, and Share for `.json` files on Chromium.

- Upgraded `@hp/shared` to 0.30.0, which adds optional custom lists, multi-select, and list sharing (see TEMPLATE.md).
- The example text areas use the shared `hp-input` form class, the `any` icons are transparent outside the frame like `favicon.svg` and the other apps, and the README names the pinned `@hp/shared` version.
- Upgraded `@hp/shared` to 0.29.1, so the side menu's Reset confirm bar says "All your data will be cleared. Are you sure?", and dropped the `resetDescription` it no longer shows.
- Upgraded `@hp/shared` to 0.29.0, which adds the `ItemManagerSheet` for managing tags, custom fields, and custom dates.
- Upgraded `@hp/shared` to 0.28.0 and moved the header and tab bar to the shared `AppChrome` and toasts to the shared `Toast` / `useToast` (#417, #419).
- Upgraded `@hp/shared` to 0.25.2, so Export can offer Save file or Share on devices that can share files.

- Upgraded `@hp/shared` to 0.25.1 (Alerts sheet pins its header and Close button).
- Upgraded `@hp/shared` to 0.25.0, so the menu backup buttons read Export and Import.
- Upgraded `@hp/shared` to 0.24.0, so About no longer links to the retired Data Collection page (#261).

- Added a starter `portal.json` for the app's Portal tile, described in `TEMPLATE.md` (#341).
- The header **Install** button is removed; Install stays in the side menu (#330).

### Changed
- Wired starter form sheet using `ModalSheet` and pinned `.hp-form-actions` (Cancel left, Save right), removed duplicated shared CSS helpers, updated `TEMPLATE.md` with UX pattern guidelines, and upgraded `@hp/shared` to 0.23.0 (#264, #231).

- Saved data uses a field store (`fields`, one record per field, `saveFields`) instead of one `data` document, and reloads when another tab saves (`onChangedElsewhere`), following the shared "Store layout" guidelines (`@hp/shared` 0.19.0, #266, #152). The template has no users, so there is no move; an app that already saved one document moves it with `splitDocStore`.

### Added

- `licenses.txt` in the build with the license notices of the bundled packages (`licenseNotices`, #248). Rename `appName` in `vite.config.ts` with the app.

Service worker shell cache `my-app-shell-v4` to `my-app-shell-v5`.


### Fixed

- Phones: after swiping sideways on the bottom tab bar to change tabs, the next tap on a tab now selects it (`@hp/shared` 0.18.0, #295). Service worker shell cache `my-app-shell-v3` to `my-app-shell-v4`.

### Changed

- Pinned top title bar (`@hp/shared` 0.17.0, #286): the title bar with the menu and the link back to Horse Pocket stays at the top while the page scrolls. Service worker shell cache `my-app-shell-v2` to `my-app-shell-v3`.
- Moved to `@hp/shared` 0.16.0 (#264). Help and About no longer have a close X; the bottom button closes them (Help keeps "Got it"). The shared red trash button (`TrashDeleteButton`) is available for deletes and clears.
- Service worker shell cache bumped to `my-app-shell-v2`.

### Added

- First version, built from `templates/app` on `@hp/shared` 0.15.0. Service worker cache `my-app-shell-v1`.
- The header shows the app icon (`favicon.svg`, `.app-mark`, 28 px, as in Turn) next to the app name.
- The shared floating add button (`FloatingAddButton`, as in Shed) as the app's Add action, with its spot saved under `my-app_add_button_v1`.
