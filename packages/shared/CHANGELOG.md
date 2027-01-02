# Changelog

All notable changes to `@hp/shared` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

Released snapshots live in `published/<version>/` and are tagged `shared-v<version>`.
Apps pin a snapshot with a `file:` dependency and may stay on an older version
until they are ready to upgrade. Breaking changes require a major bump.

## [Unreleased]

## [0.35.0] - 2027-01-02

### Added
- `ReorderableList`: rows reorder by pointer drag or by Arrow Up/Down on a focused handle. The header button enters reorder mode and becomes a check to leave it.

## [0.34.1] - 2027-01-02

### Added
- `PlatformFilterMenu`: the compact “Platforms: All / N selected” checkbox menu from Couch, with optional `noun`, `showSelectAll`, and `clearAlways` so other apps can reuse it.

## [0.34.0] - 2026-12-24

### Added
- FullScreenView: optional `layout="chrome"` for menu-opened list and manager views. The view sits below the pinned app header and above the phone tab bar (below the whole top chrome on wider screens), so the app icon, title, menu button, and tabs stay visible and usable. The header and tab bar are raised above the view, and the side menu, sheets, and confirm bars still open on top. Picking a tab (tap or swipe) or another side menu item closes the view; the back arrow, Escape, and Back close it as before.

### Changed
- ListManagerSheet and TagManagerSheet use `layout="chrome"`, so the side menu stays reachable from the lists and tags managers.

## [0.33.3] - 2026-12-24

### Added
- shareOrDownloadTextFile and saveTextFile: Share opens the share sheet directly with a text file (downloads it where files can't be shared or the browser refuses the share; closing the share sheet is a quiet cancel), and Save file downloads it.
- useSaveOrShare returns reset(), which closes its chooser and clears its error.

### Changed
- ListManagerSheet (Couch and Loft lists): Share in a list's ... menu and the Share icon in an opened list open the share sheet directly. A separate Save file item in the ... menu and a Save file icon in the opened list download the list. The Save file / Share panel under a list or at the top of an opened list is gone, so lists no longer move down and the panel no longer stays open when the screen is reopened.
- SideMenu: closing the menu also clears a share still in progress in the Export chooser. The chooser itself was already closed when the menu closed.

## [0.33.2] - 2026-12-24

### Added
- SideMenu: optional importAccept and prepareFileImport, so an app can accept and handle other import files (such as Stall's shared events and .ics files). Defaults are unchanged.
- SelectionActionBar: optional primaryIcon and showPrimary.

## [0.33.1] - 2026-12-23

### Removed
- `AchievementsScreen`: the line at the top ("X of Y earned. Each one unlocks the first time you try a feature. Nothing leaves this device.") is gone, so the screen starts with the list.

## [0.33.0] - 2026-12-23

### Added
- `TagManagerSheet`: the side menu's full-screen tags manager, laid out like `ListManagerSheet`. It has a pinned header with the back arrow and "Tags", a "New tag" add row at the top that stays in view while the list scrolls, and one row per tag with its color dot, name, optional usage count, and quick action buttons: Rename (pencil, which turns the row into a name field with save and cancel), Color (palette, which opens an inline row of swatches), and Delete (trash). Apps without tag colors leave out `colors` and `onChangeColor`, and then no dots or color button show. Optional `canRename`, `canChangeColor`, and `canDelete` per tag, and `locked` tags, hide actions for built-in tags. Names are trimmed, spaces collapsed, and duplicates (ignoring case) refused. Back closes an open rename or swatch row first, then the Tags screen. Delete calls the app, which removes the tag and detaches it from items, usually with an Undo toast.
- `TagsMenuEntry`: the side menu's Tags entry (`Tags` icon), for `SideMenu`'s `extraItems`.

## [0.32.1] - 2026-12-23

### Fixed
- `ListPickerSheet` (the "Add to list" / "Add to meal..." picker) now sits above detail cards (`ModalSheet`, z-index 70), so "Add to..." from the ellipsis menu on a title, book, or food details card opens on top of the card instead of behind it. It stays below the ellipsis menu, toasts, and confirm bars (#444).

## [0.32.0] - 2026-12-23

### Added
- Detail card sections, from Stable's person card: `DetailSection` (collapsible, with an icon, title, count badge, chevron, and an optional compact header action), `DetailSections`, `DetailRow` (label and value), and `SectionHeadAction`, with their styles in `chrome.css`. Stable's person card uses them, and so does Shed's food details card.

## [0.31.3] - 2026-12-23

### Fixed
- `ModalSheet` header controls passed as `headerActions` (with the circle X) sit in the top-right corner of the header again, instead of right beside the title (#444).
- Alerts: the first alert is no longer partly hidden under the pinned range/tools toolbar, and no gap opens above the toolbar while the list scrolls. The toolbar is now pinned outside the scrolling list (#330).

## [0.31.2] - 2026-12-23

### Added
- `ListManagerSheet` takes optional `renderListContent`, which draws a list's items in a full-screen view of that list, and `emptyListText` (#444).

### Changed
- `ListManagerSheet` rows show the list name and a ⋮ menu (Rename, Share, Delete) instead of an always-editable name, an item count, and separate export and delete buttons. Rename turns the row into a name field with save and cancel buttons. With `renderListContent`, tapping a list opens it full screen, with the list name, Rename list, Share list, and a circle X in the pinned header (#444).
- While a full-screen list view is open, the selection bar shows above it and stays under the list picker (#444).

## [0.31.1] - 2026-12-23

### Added
- `ModalSheet` takes optional `headerActions`, controls shown in the pinned header just before the circle X when `dismissStyle="x"`, such as a detail card's ellipsis menu and quick action (#444).

## [0.31.0] - 2026-12-23

### Added
- `ActionMenu`: an icon-only ellipsis button that opens a small menu of labeled actions, each with a mini icon (`danger` for destructive ones). It stays inside the screen, and closes on an outside tap, Escape, Back, or after picking an item (#444).
- `ListFilterBar` takes `allLabel` for its first option (default "All").
- `SelectionActionBar` takes `extraActions`, extra icon buttons before the remove button.
- `ListPickerSheet` takes `allOptionLabel` (a first choice such as "Watchlist", returned as `ALL_OPTION`) and `hideNewList`.
- `ItemManagerSheet` takes `presentation="fullscreen"`.

### Changed
- `ListManagerSheet` is full screen with the pinned back arrow, like Help (#444).
- `ListFilterBar` is a compact dropdown like the sort menu instead of a row of chips (#444).
- `ListPickerSheet` uses the full-screen view with the pinned back arrow, and Cancel / Done stay pinned at the bottom.

### Fixed
- Share for list files and backups on Chrome, Edge, and other Chromium browsers: Chromium refuses to share `.json` files, so Share ended with "Couldn't share the file." A `.json` file is now shared as a `text/plain` copy named `<name>.json.txt` with the same contents, and if the browser still refuses, the file is saved instead (#444).

### Changed
- Backup file names from `backupFilename` are now `hp-<appId>-YYYY-MM-DD.json`, or `hp-<appId>-YYYY-MM-DD.encrypted.json` for password-protected backups, instead of `horse-pocket-backup-<appId>-...`.
- The Your Data menu (`SideMenu`) backup buttons now read **Export** (`FileDown`) and **Import** (`FileUp`) instead of Export JSON and Import JSON. Backups are still JSON files.

### Added
- `useCameraAccess` (with `cameraAvailable` and the `CameraAccess` type): the live camera-availability check moved from Shed, so apps that scan with the camera only can hide their camera buttons when no usable camera is available (#346).

### Removed
- The retired Data Collection page (`'data'`) from `LEGAL_PAGES`, `LEGAL_PAGE_LABELS`, and the legal page URLs, so About no longer links to `/data/` (#261).

## [0.30.0] - 2026-12-23

### Added
- Custom lists (#444), opt-in; no app changes until it adopts them. Pure helpers (also at `@hp/shared/lists`, no React): `NamedList`, `createList`, `renameList`, `deleteList`, `addItemsToLists`, `removeItemsFromList` (returns `orphanedItemIds`, the items now on no list), `removeItemsFromAllLists`, `setListItemQuantity`, `visibleItemsForList`, `sanitizeLists`, `findListByName`, and `cleanListName`.
- Single-list and catalog share files (`hp-list` / `hp-catalog`), separate from backups: `buildListFile`, `buildCatalogFile`, `listFilename`, `catalogFilename`, `parseSharedListImport`, `parseSharedCatalogImport`, `mergeImportedList`, and `mergeImportedItems`.
- Tap-and-hold multi-select: `useMultiSelect` and `SelectionActionBar` (icon buttons), with `createLongPress`, `toggleSelected`, and `pruneSelected` underneath.
- `ListPickerSheet`, `ListManagerSheet`, `ListsMenuEntry`, `ListFilterBar`, `ListExportButton`, `ListImportButton`, `useSaveOrShare`, and `SaveShareChooser`.
- `ItemManagerSheet`: optional `toolbar`, `rowActions`, and `rowExtra`.

### Changed
- `SideMenu`'s Save file / Share choice is now drawn by `SaveShareChooser`. It looks and works as before.

### Fixed
- `useBackToClose`: when two overlays close at once, Back no longer needs an extra press to get past the one underneath.

## [0.29.1] - 2026-12-21

### Changed
- `SideMenu`: the `Reset app data` confirm bar now says "All your data will be cleared. Are you sure?" in every app, under the "Reset <app>?" title. The app's `resetDescription` and the extra sentences about the terms, backups, and other apps are no longer shown, so the text fits the compact bar. `resetDescription` is now optional and ignored, so apps that still pass it keep typechecking and can drop it.

## [0.29.0] - 2026-12-21

### Added
- `ItemManagerSheet` (with `ManagedItem`, `NewManagedItem`, `cleanItemName`, and `findItemByName`): a manager sheet for a list of named items, modeled on Bleat's Edit tags sheet. Add an item, rename items inline, and delete with the red `TrashDeleteButton`. Optional `colors` shows the compact `ColorSelect` dropdown on the add row and each item (tags); optional `showDefault` shows a `Default` checkbox (custom fields and custom dates). Names are trimmed, inner spaces collapsed, and duplicates (ignoring case) are refused with a short message. `locked` items and items rejected by `canDelete` get no delete button. A row shows its `count` when set. Built on `ModalSheet`, so the header stays pinned, the list scrolls, the page behind can't scroll, and Back closes only this sheet. Styles are in `chrome.css` under `.hp-item-manager*`.

## [0.28.0] - 2026-12-21

### Added
- `AppChrome`: the shared top chrome (menu button, brand mark, title and byline, optional header `actions`, one optional `headerBelow`, and the optional `TabBar`), always in the order `chrome.css` expects, so the phone rule that hides the header's bottom divider above the search bar works on every tab (#417).
- `Toast` and `useToast` (with `toastDuration`, `TOAST_MS`, `TOAST_ACTION_MS`): a low-profile toast pill above the phone tab bar and floating add button. `showToast(message)` stays about 3 s; `showToast(message, { action: { label: 'Undo', onAction } })` adds an action button and stays about 5 s. A toast with an action shows a slim accent countdown bar along its bottom edge. A new toast replaces the previous one (#419).
- `ConfirmSheet`: a toast-style bottom bar that matches the Undo toast, with the prompt on the left and a circle X (cancel) and a circle check (confirm) on the right, for heavier or multi-item destructive actions. Props: `open`, `title`, optional `body`, `confirmLabel`, `cancelLabel`, `tone` (`danger` or `accent`), `onConfirm`, `onCancel` (#419).
- `SideMenu`: `Reset app data` now confirms with the toast-style `ConfirmSheet` bar instead of an inline box (#419).
- `ColorSelect`: the compact color dot dropdown used by Bleat's tags and Stall's events, as one shared control (#417).


## [0.27.0] - 2026-12-21

### Changed
- `ModalSheet`, `SideMenu`, and `CameraScanner` lock background scroll and close on Back. Help, Achievements, and Alerts are full-screen views with a pinned back arrow; About is a popup card with the pinned circle `X` (#404).

### Added
- Overlay primitives (#404): `useBodyScrollLock(active)` (ref-counted, keeps the scroll position), `useBackToClose(active, onClose)` (stacked, so Back closes the topmost overlay only), `FullScreenView` (pinned top bar with an icon-only back arrow, scrolling body, optional pinned bottom bar), and `ModalSheet`'s optional `dismissStyle="x"` (pinned top-right circle `X` instead of the bottom button). `ModalSheet` now pins its header, scrolls its intro and content in `.sheet-body`, and pins its bottom actions; existing props are unchanged.

## [0.26.0] - 2026-12-20

### Added
- `CheckMarkerButton` and `BookmarkMarkerButton` (#386): the round check (finished, watched, read) and bookmark (saved) markers, promoted from Loft's Finished and Readlist buttons and Couch's Watched and Watchlist buttons (noted on #108). `.marker-btn` with `.check-marker-btn` or `.bookmark-marker-btn`, and `.is-on` when set. The check gets heavier when on, and the bookmark switches to `BookmarkCheck`. Taps stop at the button, so they don't open a parent row. Sift uses them first; Loft and Couch keep their own copies until they upgrade.
- `HeaderIconButton` (#386): a top-right header icon button in the Alerts bell's slot, size, hover, and count badge (`.header-icon-btn`, `.header-icon-badge`). `HeaderAlertsButton` is now built on it, with the same markup and classes as before. Sift uses it for Bookmarks.

## [0.25.2] - 2026-12-19

### Added
- Export in the menu's Data section offers **Save file**, **Share**, and **Cancel** on browsers that can share files, so a backup can go straight to the share sheet (#54). Browsers that can't share files download right away, as before. The password check still runs first, and a backup without a password is marked with a red "Unencrypted" label. **Export backup first** in the Reset box still downloads directly.

## [0.25.1] - 2026-12-19

### Fixed
- `AlertsSheet`: the title and toolbar (range, Refresh, Mark all read, Mark all unread, Clear read) stay pinned at the top, and **Close** stays pinned at the bottom. Only the alerts list (or the empty/off message) scrolls between them, so Close no longer needs scrolling to reach when there are many alerts.

## [0.22.0] - 2026-12-19

### Changed
- Shared in-app wording (#240, #214):
  - `AboutSheet`: adds `DEFAULT_DEV_NOTICE` ("These apps are in active development and may contain bugs or be changed or removed without warning. Back up your data regularly.") as the default `devNotice`.
  - `LegalNotice`: replaces the shared first-visit paragraphs with "This app is in active development. By using this app, you agree to the Horse Pocket Terms of Use and Privacy Policy." (dropping Data Collection), and makes `details` optional for app-specific lines under it.
  - `HelpSheet`: adds `DEFAULT_HELP_INTRO` ("Expand the sections below for help with how to use this app."), optional `discussionsUrl` prop (renders a "GitHub Discussions" link under the intro), and `discussionsCategoryUrl(appId)`.
  - `SideMenu`: adds `DEFAULT_DATA_NOTE` as the default `dataNote`, and shortens the storage line to "This app uses approximately {size}." (keeping the nearly-full warning), the same on web and Android (#214).

## [0.21.0] - 2026-12-17

### Added
- Shared alerts (#330): `AlertsSheet` (range dropdown, compact icon toolbar for Refresh, Mark all read, Mark all unread, Clear read, and a notify button shown only while notification permission hasn't been asked; rows with a read/unread checkmark and the trailing red trash icon; bottom `Close`), `HeaderAlertsButton` (bell with unread badge; grayed-out crossed-out bell with no badge when alerts are `Off`), the alerts range helpers (`AlertsRange`: `off`, `1d`, `1w`, `1m`, `1y`; default `1w`; forward and backward labels; `normalizeAlertsRange`, `alertsWindowEdge`, `isInAlertsWindow`), the shared deleted-alert merge (`mergeAlerts`, `addDeletedAlertIds`, `sanitizeDeletedAlertIds`), and the shared notification helper (`getNotificationPermission`, `requestNotificationPermission`, `dispatchLocalNotification`).
- Header and Alerts sheet styles in `chrome.css`.

## [0.20.0] - 2026-12-17

### Added
- `ProgressRing` and `ProgressMotion` (#262): progress for slow on-device work. The ring fills with color as real progress comes in and keeps turning at a steady pace between updates, so a stall shows; with reduced motion it pulses slowly instead. No visible wording (screen readers get a label). Each app picks its icon, color, size and placement. Pure helpers `clampProgress`, `progressOf` and `megabytes`.
- `newId` and `localDayKey` (`core/ids.ts`), which Shed, Stall, Turn, Wad and Couch each had a copy of. Pure code can import them from `@hp/shared/ids`; `isPlainRecord` is also exported as `@hp/shared/safety`.
- `hasMediaInput`, `isPermissionBlocked` and `mediaBlockedNote` (`web/mediaAccess.ts`): Shed's camera pattern (show the feature only with the input; when access is blocked, keep the button and say how to allow it) for camera or microphone.
- Shed's form look as namespaced classes in `chrome.css`: `hp-field`, `hp-field-label`, `hp-input`, `hp-form-error`, `hp-form-actions` and `hp-form-spacer`. Apps with their own `.input` or `.field-label` are unchanged.

No new storage keys, hosts or CSP change. Bleat is the first app to use these; the other apps can switch from their copies when next changed.

## [0.19.0] - 2026-12-16

### Added
- Store layout helpers (#266): `saveList`/`loadList` save an ordered list one record per item, each record holding its place; `saveFields`/`loadFields` save separate values one record per field. The README's new "Store layout" section gives the guidelines (lists per record, settings in a field store, ISO times, what goes in a backup).
- `splitDocStore`: a one-time, verified move of one big document into per-record stores. It writes the new records in one transaction, reads them back and compares, runs the app's own check, marks the move done, and only then deletes the old document. Any failure keeps the old document and returns `'failed'`. Two tabs take turns (Web Locks). `AppDatabase` gains `readDoc`, `readEntries`, `replaceStores` and `deleteDoc` for it, plus the pure `listEntries`, `listFromRecords`, `fieldEntries` and `sameEntries`.
- `onChangedElsewhere` (#152): after a save that wrote something, the database tells the app's other open tabs which store changed (`BroadcastChannel` named after the database), so they can reload instead of saving over it with a stale copy. Notices are gathered for 150 ms. No new storage keys, hosts or CSP change.
- `licenseNotices` Vite plugin (#248): writes `licenses.txt` with the license text of every third-party package bundled into the app, plus any listed in `extra`. `copyOcrAssets` also copies Tesseract's `worker.min.js.LICENSE.txt`.

### Changed
- `CameraScanner` (and `BarcodeCameraScanner`): `onUseCameraApp` and `onChoosePhoto` are optional. Leave them out for a camera-only scanner: the use-camera-app and choose-photo buttons are then not shown, and the live view keeps its layout with a spacer where the choose-photo button was (Shed, #260). Apps that pass them see no change.

### Tests
- Real-browser test (headless Chrome, skipped without it): an old one-document database moves into per-record stores with the same rows in the same order, and two tabs holding the same data edit different rows and both edits are kept, each tab hearing the other's save.

## [0.18.0] - 2026-12-16

### Fixed
- Phones: after swiping sideways on the bottom tab bar to change tabs, the next tap on a tab now selects it. The bar uses `touch-action: pan-y`, and after a sideways swipe Chrome drops the `click` of the next tap on the bar for about half a second (the tap only focuses). `useTabSwipe` now selects the tab on `pointerup` for a touch tap, which still arrives, and ignores the `click` that follows so a tab is not selected twice. Keyboard clicks work as before. Swipe, `touch-action` and look are unchanged.

## [0.17.0] - 2026-12-16

### Changed
- The top title bar (menu, app name, link back to Horse Pocket) stays pinned at the top while the page scrolls, on phones too. On phones `.top-chrome` is `display: contents`, so the sticky `.app-header` sticks within `.app-shell`; desktop is unchanged (`.top-chrome` was already sticky).
- New `.header-below` wrapper for what sat under the title row inside the header: the header search (Couch, Loft, Shed, Stall) or Wad's budget summary. Place it right after `</header>`, inside `.top-chrome`. It keeps the old padding, background and bottom border, so the top of the page looks the same, and on phones it scrolls away under the pinned title bar. Apps that don't use it look as before.

## [0.16.0] - 2026-12-16

Step 1 of the shared sheet and button cleanup (#264): sheets have no close X, and a shared red trash delete button. Shared only: apps adopt it in their own PRs.

### Added

- `TrashDeleteButton` (`ui`): a red trash-can icon button for anything that deletes or clears, modeled on Shed's row delete (`ghost-btn icon-btn`, 38px, 16px `Trash2`) in the `--danger-text` color. `label` is required (accessible name and tooltip). The `row-delete` class keeps it at the row's trailing edge.
- `ModalSheet`: `dismiss` (`'close'` default, or `'cancel'`) picks the bottom button text; `showDismissButton` (default `true`) hides it when the content has its own Cancel or Close; `dismissDisabled` (default `false`) disables it.

### Changed

- `ModalSheet` has no close X. The bottom button is the one back-out control: Close for sheets that don't save, Cancel for forms. Escape and a backdrop tap still close the sheet. On open, focus goes to the sheet itself instead of the X, so it doesn't scroll to the bottom button. Focus trap and focus restore are unchanged.
- **Breaking (look only):** apps that hid the shared bottom button with CSS and relied on the X (Loft Add book and Remove confirm, Stall event form) show no back-out button until they adopt 0.16.0 and stop hiding it. `closeLabel` is deprecated and ignored, but still accepted, so calls compile unchanged.
- `chrome.css`: `.sheet-actions` gets `gap: 8px`, `align-items: center` and wrapping, so buttons an app adds beside Close or Cancel line up.

## [0.15.0] - 2026-12-10

A fair random pick and a die icon (#157). Shared only: no app uses them yet. The Couch and Loft die buttons (#157) and Turn (#158) adopt them in their own PRs.

### Added

- `randomIndex(n)` (`core`): a random whole number in [0, n) from `crypto.getRandomValues` with rejection sampling, so every value is equally likely. Never `Math.random`. `n` must be a whole number from 1 to 2^32; anything else throws a `RangeError`. `n = 1` returns 0.
- `pickRandom(items)` (`core`): one random item from a list, each equally likely. Throws a `RangeError` on an empty list.
- `DieIcon` (`ui`): the die symbol for random-pick buttons, drawn with lucide's `Dice5`. Decorative (`aria-hidden`), so the button around it carries the label.

## [0.14.0] - 2026-12-09

Platform-neutral user-facing text in the shared components (#172) and the shared parts of the UI consistency work (#175 items 2, 3, 7 and 10). Apps adopt it in their own PRs.

### Added

- `TabBar`: a tab can show a number badge (`badge` on its tab definition), like Couch's own tab bar. It is hidden when missing or 0, and shows "99+" above 99. `formatTabBadge` is exported (#175 item 2).
- `SideMenu`: optional `installName`, the name in the menu's Install entry ("Install <installName>"). It defaults to `appName`, so nothing changes until an app passes its full name, for example "Couch from Horse Pocket" (#160). The menu title, storage line and reset text still use `appName`.
- `installInstructions(appName, ios)`, the manual install text used by `useInstallPrompt`, is exported.

### Changed

- `HeaderSearch`: the submit button is now an icon-only magnifier (accessible name "Search") and shows in both local and online mode, so the bar looks the same on every tab. Enter still submits. In online mode it is disabled only while a search is running. In local mode submitting only closes the on-screen keyboard (#175 item 3).
- `AboutSheet` no longer shows "Shared library v…" (#175 item 7).
- `SideMenu`: the "Your Data" heading is now "Data" (#175 item 10).
- Neutral text (#172): the legal notice says "Clearing app data erases it". The startup message when saved data can't be opened is one short line ("<App> can’t use the data saved on this device. Nothing was changed. Reload to try again."). The failed-save banner says "Storage may be full or blocked." The camera-denied message (label and barcode camera) no longer says "this site" or "your browser settings". The default `StorageUnavailableError` message is "Storage is unavailable." The iOS install instructions say "use Share" instead of "tap Share".

## [0.13.0] - 2026-12-09

A generic barcode reader, moved out of Shed so Loft can reuse it for ISBN scanning (#104, #40). Nothing here checks or cleans a
code: UPC and ISBN rules stay in the apps.

### Added

- `canReadBarcodes(formats)`, `readBarcode(photo, formats)`, and `readBarcodes(photo, formats)` (`web`): read a still photo with the browser's `BarcodeDetector` and return the raw value and format (`{ rawValue, format }`, or `null` / `[]` when nothing is found). Only the requested formats the browser supports are asked for, and `canReadBarcodes` is true when at least one is supported. Runs on the device.
- `BarcodeCameraScanner`, `barcodeCameraProps`, `BARCODE_FRAME_ASPECT`, `BARCODE_CAPTURE_PAD`, `BARCODE_SCAN_HINTS`, and `BARCODE_CAMERA_TEXT` (`ui`): `CameraScanner` with a wide frame, barcode hints and words, and a roomy capture. The app keeps `thresholds` and can override `frameAspect`, `capturePad`, `hints`, and `text`.

## [0.12.0] - 2026-12-09

Local achievements, the shared module (#49). Per-app lists come later (#125 to #128).

### Added

- `createAchievements` and `ACHIEVEMENTS_STORE` (`core`): the engine. An app passes its list (id, name, short hint) and calls `earn(id)` the first time a person uses a feature. Repeats and unknown ids are ignored, and an `earn` before load finishes is applied after. Records (`{ id, earnedAt }`) go in their own `achievements` object store in the app's `<appId>_data` database, so add `ACHIEVEMENTS_STORE` to the app's `stores` and raise its database `version`. They are not in backups (keep them out of `exportData`) and Reset clears them with the database. Ids that leave the list are removed on load. Nothing is awarded retroactively.
- `useAchievements`, `AchievementToast`, `AchievementsMenuEntry`, `AchievementsScreen`, `AchievementToastToggle` and `TrophyIcon` (`ui`): one gold trophy for every achievement, a quiet toast (turn it off with the toggle, which is remembered in the database's meta store), a side-menu entry that stays locked until the first achievement, and a list where unearned ones show as locked and reveal nothing.
- `SideMenu` takes an optional `extraItems` prop, rendered after About.
- `saveCollection` takes an optional `{ quiet: true }`, which keeps that save's result out of the failed-save banner. Achievements use it.
- `--achievement-gold` theme token and the achievement styles in `chrome.css`.

## [0.11.0] - 2026-12-09

The backup password is hidden by default (#56). The encrypted file format is unchanged, so every backup
already made still opens, and files made by 0.11.0 open in older versions. Apps get the new menu when they
move their pin to 0.11.0.

### Changed

- The Your Data menu (`SideMenu`) no longer shows a password field. A "Protect with a password" checkbox shows a Password field and a Confirm password field, with a note that a forgotten password can't be recovered. Unticking clears both fields, and Export JSON then makes a normal file. With the box ticked, export is refused with a plain message right under the Confirm password field if the password is empty or the two don't match. The fields at fault are marked for screen readers, and the message clears when the person edits a field or unticks the box.

### Added

- `ExportProtection`, `NO_EXPORT_PROTECTION`, `setProtect`, `checkExportProtection` and the `PASSWORD_*` messages (`core`): the checkbox and password rules as plain logic, with tests.

## [0.10.0] - 2026-12-05

The move to horsepocket.com is done, so the temporary notice is gone (#162).

### Removed

- `MoveNotice` (`ui`), `moveNoticeState` and `MOVE_NOTICE` (`core`), and the `.move-notice` styles. Apps on 0.9.0 are unaffected until they move; remove the `<MoveNotice>` line from `App.tsx` when you do.

## [0.9.0] - 2026-12-04

A temporary notice for the move to horsepocket.com (#162).

### Added

- `MoveNotice` (`ui`) and `moveNoticeState` / `MOVE_NOTICE` (`core`): a message above the tab bar saying Horse Pocket is moving to horsepocket.com at 9:00 pm EST on 4 Dec 2026, that saved data does not move with it, and offering Download backup. It closes for the visit, hides on the new address, and keeps showing for 12 hours after the move time in case the move runs late. Remove it after the move.

## [0.8.0] - 2026-12-03

The app's own database. Step 3 of the storage plan (#140). Nothing in 0.7.0 is needed to use it, but
apps that move to 0.8.0 must also move their user data into `AppDatabase`.

### Added

- `openAppDatabase` and `AppDatabase` (`core`): one IndexedDB database per app (`<appId>_data`), written without a library. `loadCollection` and `saveCollection` keep one record per id and write only what changed (`diffEntries`, `entriesById`, `recordSignature`). `loadDoc` and `saveDoc` keep one document. Saves are queued, reported to the failed-save banner, and the browser is asked once to keep the storage (`navigator.storage.persist()`) after the first real change a person saves.
- `migrateFromLocalStorage` (`core`): moves old localStorage data into the database once. It copies, checks the record counts, marks the move done inside the database, and only then deletes the old keys. Two tabs take turns (Web Locks). A failed move keeps the old data and tries again at the next start.
- `useStartupLoad` and `StartupScreen` (`ui`): the loading screen, and the message when the database can't open (`StorageUnavailableError`) or a load fails.
- `deleteAppDatabase` (`core`) and `estimateStorage`: `createResetPlan` now deletes the app's own `<appId>_data` database (and no other), and the menu reads `navigator.storage.estimate()`.

### Changed

- The import size cap (`MAX_IMPORT_BYTES`) is 50 MB, up from 5 MB. The menu shows a backup's size when it is over 5 MB, because an older copy of an app may refuse a file that big.
- `SideMenu` needs a `database` prop. Its usage line now shows the app's size and the whole site's usage against the browser's allowance, instead of localStorage characters.
- `formatStorageSize` takes bytes and adds GB. `isStorageNearlyFull` takes `{ usage, quota }`.

### Removed

- `measureLocalStorage`, `LOCAL_STORAGE_LIMIT_CHARS`, and the `source` field of `readBackup`. Old single-app backup files (before the shared `horse-pocket-backup` format) are no longer read.

## [0.7.0] - 2026-12-03

### Added

- `saveUserData`, `reportSaveResult`, `hasSaveFailed`, and `subscribeSaveStatus` (`core`): save the person's own data and track whether the last save failed. `useSaveFailed` and `SaveFailureBanner` (`ui`) show a persistent alert with a Download backup button (`downloadPlainBackup`, `web`) while the browser refuses to save. Styles are in `chrome.css` (#140).
- `SideMenu` shows how much localStorage the app and the whole site use, and warns at 80% of about 5 MB (`measureLocalStorage`, `isStorageNearlyFull`, `formatStorageSize`) (#140).

## [0.6.0] - 2026-12-03

### Added

- `FloatingAddButton`, `parseFloatingPosition`, and the position helpers (`ui`): a round add button that floats bottom right above the phone tab bar, or at the bottom right of the window at 768px and wider. Press and hold, then drag, to move it. It snaps to a side edge. The app saves the position (shared touches no storage). Styles are in `chrome.css`. Version `0.6.0` (#117).
- `ModalSheet` takes an optional `titleAside` rendered immediately after the title. Omitting it leaves the header markup as it was. The `0.3.0` snapshot includes this so an app can use it without a new shared release (#103).

## [0.5.0] - 2026-12-02

Live camera and on-device text reading (OCR), moved out of Shed so any app can use
them (#109). Shed is the first app on it. Nothing in 0.3.0 or 0.4.0 changed.

### Added

- `CameraScanner` (`ui`): the full-screen live camera with an alignment frame and one plain
  hint for light, glare, movement, and focus. The app passes the frame shape (`frameAspect`),
  the saved photo's margin (`capturePad`), the limits (`thresholds`), the hint wording (`hints`),
  and optionally its own dialog text (`text`). There are no built-in limits or hints. Nothing is uploaded.
- `@hp/shared/styles/camera.css`: the camera's styles (dark in light and dark mode). Import it after
  `theme.css` and `chrome.css`.
- Frame checks (`core`): `measureFrame`, `assessFrame`, `nextHintState`, `toGray`, `coverRectToSource`,
  `padRect`, the `ScanThresholds` and `ScanHints` types, and `checkScanConfig`, which names what is wrong
  with a config. Also at `@hp/shared/frame-analysis` for tests that run under `node --test`.
- `createOcrReader` (`web`): a lazy Tesseract.js reader. The app passes `loadTesseract: () => import('tesseract.js')`,
  so tesseract.js is not a dependency of shared and loads only on the first read. Each app gets its own
  IndexedDB model entry (`<app>-ocr`) through `app`, which is also `reader.cachePath` for Reset app data.
  Helpers: `ocrCachePath`, `ocrAssetPaths`, `ocrStatusText`, `fitWithin`, `stretchRange`.
- `@hp/shared/ocr-assets`: `copyOcrAssets({ appRoot })` copies the Tesseract worker, WebAssembly cores, and
  the language model into the app's `public/ocr/`, so they are served from the app and never from a CDN.
  The app's CSP needs `'wasm-unsafe-eval'` and a `worker-src` that allows the app itself, and no new host. Shed uses `worker-src 'self' blob:`. The reader loads the worker from the app (`workerBlobURL: false`), so `'self'` is what it needs. Shed keeps `blob:` because it has not been checked in a browser whether it can go.

### Not included

- Barcode scanning. Reading an app's own results (such as Shed's nutrition label parser, or the "poor read"
  rule) stays in the app.

## [0.4.0] - 2026-12-02

Header search, sort menu, and filter chips for the apps (#44, #23 stage 4, #22).
No app is wired to them yet. Existing snapshots and app pins stay as they are.

### Added

- `HeaderSearch`: one header field. List tabs filter as you type (`Search this list`, magnifying glass). Discover submits an online search (`Discover something new`, globe). Clear button, accessible label, and Escape to clear. The text is not saved, and it clears when the tab changes. The field never calls the network.
- `FilterChips`, `SortSelect`, and `ListControls`: the Discover chip row and the Upcoming sort menu. Each app passes its own chips and sort options.
- `EmptyMatches` and `noMatchesMessage`, for example "No matches in your Watchlist".
- List helpers: `applyListQuery`, `itemMatchesQuery`, `foldSearchText`, `compareFoldedText`, `compareNumbers`, and `pickOption`. Search is case- and accent-insensitive and can match a title, an author, or a name. Filters run first, then search, then the active sort.

### Changed

- `ModalSheet` takes an optional `titleAside`. When it is set, the title and that content sit in `sheet-title-row`. When it is omitted, the header markup is unchanged. The row's layout stays in the app. This is the same slot as the in-place 0.3.0 edit on #105, so an app that moves to 0.4.0 keeps it. Kale, 2026-12-02.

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
