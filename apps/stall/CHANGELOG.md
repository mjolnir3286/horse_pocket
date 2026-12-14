# Changelog

All notable changes to Stall are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Stall MVP, a list of things coming up, built from `templates/app` on `@hp/shared` 0.15.0 (#156).
- Upcoming tab (opens first): next dates in order, a range filter (next day, next 7 days, next month, all), search, and a Due soon mark on events in the next 24 hours when the app opens. A repeating event shows only its next date.
- History tab: past one-off events, newest first, with search.
- Add button on both tabs. The form has title, date, time, repeat (hourly, daily, weekly, monthly, yearly, or every N), optional location, notes, reminder and color. Tapping an event edits it (with Delete); the copy icon opens the Add form filled in.
- Each event gets an automatic color, shared by all its repeats, and the color can be changed.
- Add to calendar: an `.ics` download with the repeat, location, notes and reminder, or a Google Calendar prefilled link with the repeat and location. One-way only.
- Side menu: default reminder for new events, plus backup and Reset.
- Events and the setting are saved in the `stall_data` IndexedDB database, covered by Reset and backup, with imports rebuilt from known fields.
- Service worker cache `stall-shell-v1`.
