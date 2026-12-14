# Changelog

All notable changes to Stall are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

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
