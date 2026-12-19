# Changelog

All notable changes to Stall are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed
- Updated shared and Stall in-app wording (About intro, removed About disclaimer and Lucide credit, first-visit notice, Help intro + GitHub Discussions link, menu data/storage lines) and upgraded `@hp/shared` to 0.22.0 (#240, #247, #214).

## [0.4.0] - 2026-12-17

### Added

- Shared Alerts sheet (#330, `@hp/shared` 0.21.0). The header bell opens the Alerts sheet, with an unread count badge. The sheet has the alerts range (**Off**, **Next day**, **Next week** default, **Next month**, **Next year**), a compact icon toolbar (Refresh, Mark all read, Mark all unread, Clear read, and a notify button shown only while notification permission hasn't been asked), and rows with a read/unread check mark and the trailing red trash icon. Tapping a row marks it read and opens the event. When the range is **Off**, the bell is grayed out and crossed out and checks are skipped. Checks list every event in range except alerts you deleted (row trash or **Clear read**); deleted alert IDs are saved on the device, and a listed alert you marked read stays read. Alerts for deleted or past events drop off. Alert rows are in a new `alert_items` store (database version 4). All alert state (range, alert rows, deleted alerts) stays on the device: it isn't in backups, and Reset app data clears it.

### Changed

- The Alerts card on Upcoming is removed. The header **Install** button is removed; Install stays in the side menu. Help describes the bell and Alerts sheet. Service worker shell cache `stall-shell-v13` to `stall-shell-v14`.
- Allowing notifications no longer shows a toast. The Help pop-up notifications line no longer says in-app alerts always work under the bell. Service worker shell cache `stall-shell-v14` to `stall-shell-v15`.

### Fixed

- The **Every** field for a repeat can be cleared with backspace and takes a typed number as is. It starts empty with a placeholder `1` for a new event or an interval of 1, shows a larger interval when editing, and saves 1 when left empty. Service worker shell cache `stall-shell-v12` to `stall-shell-v13`.
- History: past events no longer show the **Add to calendar** button. They keep the Copy button, and Upcoming is unchanged.

## [0.3.0] - 2026-12-16

### Changed

- Events are stored one record each (`events` store, #266). Database `stall_data` version 3. The first start moves the old one-document `data` store once with `splitDocStore` (`@hp/shared` 0.19.0): new records are written in one transaction and checked to load back exactly as before, and only then is the old document deleted. If anything fails, the old document stays, the app shows its can't-open screen, and the next start tries again. Backups are unchanged (data version 1).

### Fixed

- Two open tabs no longer overwrite each other's event edits (#152): saves write only changed events, and a tab reloads when another tab saves.

### Added

- `licenses.txt` in the build with the license notices of the bundled packages (#248).

Service worker shell cache `stall-shell-v11` to `stall-shell-v12`.


## [0.2.3] - 2026-12-16

### Fixed

- Phones: after swiping sideways on the bottom tab bar to change tabs, the next tap on a tab now selects it (`@hp/shared` 0.18.0, #295). Service worker shell cache `stall-shell-v10` to `stall-shell-v11`.

## [0.2.2] - 2026-12-16

### Changed

- Pinned top title bar (`@hp/shared` 0.17.0, #286): the title bar with the menu and the link back to Horse Pocket stays at the top while the page scrolls. The History search moved from inside the header into a `.header-below` block right after it, so on phones it scrolls away under the pinned title bar. Service worker shell cache `stall-shell-v9` to `stall-shell-v10`.
- Moved to `@hp/shared` 0.16.0 (#264). Sheets no longer have a close X. The calendar sheet closes with the bottom **Close** button. The event form keeps its own Cancel beside Save, with the shared bottom button left off (`showDismissButton={false}`, `dismiss="cancel"`) instead of hidden by CSS. Escape and a tap outside still close a sheet.
- Service worker shell cache bumped to `stall-shell-v9`.

### Changed

- History's search box moves from the page body into the header, using the shared `HeaderSearch` like Couch, Shed and Loft. Upcoming keeps its in-body search, and the placeholder stays "Search" (part of #247).
- Service worker cache `stall-shell-v8`.
- The event form has an **All day** checkbox under Date and Time. Checking it hides the Time and End time fields and saves the event with no time; unchecking it shows Time again, which is then required. The hint "Leave the time empty for an all-day event." is removed. Events already saved with no time open with **All day** checked, so nothing stored changes, and the `.ics` file and Google Calendar link are unchanged (#247).
- Service worker cache `stall-shell-v7`.
- The Add to calendar sheet's buttons are now **Add to Google Calendar** and **Add to Device Calendar (.ics)**, with Google Calendar listed first (#249).
- The `.ics` file is now typed `text/calendar;charset=utf-8`, so event names with emoji or accented letters come through cleanly (#249).
- Service worker cache `stall-shell-v6`.

## [0.2.1] - 2026-12-13

### Changed

- The app icon (favicon and PWA icons) uses a muted green palette instead of the template periwinkle.

### Fixed

- The header shows the app icon (`favicon.svg`, 28 px, as in Turn) next to the app name.
- Service worker cache `stall-shell-v5`.

## [0.2.0] - 2026-12-13

### Added

- The start time is optional. An event with no time is all-day. Optional end date and end time cover multi-day events such as trips; the form rejects an end before the start. Repeats keep the same span on each repeat.
- As you type a title in the Add form, a native `<datalist>` suggests up to 5 matching titles from earlier events, deduped ignoring case, most recent first. Picking one fills that event's location and notes if those fields are empty.
- The side-menu data note says events added to a calendar app are kept by that app, under its own privacy terms.

### Changed

- Add to calendar sheet: the intro line and the reminder line are gone. **Add to calendar** shares the `.ics` file with `navigator.share({ files })` when the browser can share files, so the phone's share panel can open any calendar app; otherwise it downloads the file. Cancelling the share does nothing. **Open in Google Calendar** stays as a second option, and both use the secondary style.
- The form's Cancel sits beside Save (or Add event), pinned to the bottom of the sheet. Delete stays on the left when editing. The shared bottom Cancel button is hidden in Stall's CSS.
- The close (X) button stays at the top of the add and edit form sheets and the Add to calendar sheet while they scroll, using a sticky header in Stall's CSS. The X is still the shared `ModalSheet` close button and works like Cancel.
- All-day events stay in Upcoming through their last day, and events with an end stay until the end. Lists show a date range for multi-day events and "All day" when there is no time. Due soon includes events already under way. Alerted occurrences are kept for about a year instead of a day, so a long event isn't alerted again.
- `.ics`: all-day events use `DTSTART;VALUE=DATE` and an exclusive `DTEND;VALUE=DATE`; timed events write `DTEND` when an end is set. Google `dates` uses date-only values for all-day events and the end when one is set.
- `sanitizeData` accepts an empty or missing time as all-day, keeps valid `endDate` and `endTime`, and drops unusable or backwards ends, so older backups still load.
- Service worker cache `stall-shell-v3`.

## [0.1.1] - 2026-12-13

### Changed

- The Add buttons on the Upcoming and History tabs are replaced by the shared floating add button (`FloatingAddButton`, as in Shed), on both tabs. Press and hold, then drag, to move it; the spot is saved under `stall_add_button_v1` in localStorage (not backed up, cleared by Reset). The content area has bottom padding so the button doesn't cover the list, and it sits above the phone tab bar.
- Service worker cache `stall-shell-v2`.

### Added

- Stall MVP, a list of things coming up, built from `templates/app` on `@hp/shared` 0.15.0 (#156).
- Upcoming tab (opens first): next dates in order, a range filter (next day, next 7 days, next month, all), search, and a Due soon mark on events in the next 24 hours when the app opens. A repeating event shows only its next date.
- History tab: past one-off events, newest first, with search.
- Add button on both tabs. The form has title, date, time, repeat (hourly, daily, weekly, monthly, yearly, or every N), optional location, notes and color. Tapping an event edits it; a Delete button with a trash icon in the form removes it, like Shed's journal; the copy icon opens the Add form filled in.
- Each event gets an automatic color, shared by all its repeats, and the color can be changed.
- Add to calendar: an `.ics` download with the repeat, location and notes, or a Google Calendar prefilled link with the repeat and location. One-way only.
- Alerts, like Couch's new-episode alerts: when Stall opens, and on **Check now**, it finds events whose next date is in the selected Upcoming range and sends one notification, or shows a message in Stall if notifications aren't allowed. Each occurrence is alerted once; alerted occurrences are kept in the `alerts` store of `stall_data` (database version 2), outside backups. A card on Upcoming shows the notification permission and has **Turn on** and **Check now**.
- Side menu: backup and Reset.
- Events are saved in the `stall_data` IndexedDB database, covered by Reset and backup, with imports rebuilt from known fields.
- Service worker cache `stall-shell-v1`.
