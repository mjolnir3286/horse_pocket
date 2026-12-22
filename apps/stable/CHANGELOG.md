# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- First version (#387), built from `templates/app` on `@hp/shared` 0.28.0. Service worker cache `stable-shell-v1`.
- People tab: search, Family, Friends, Work and custom tag filters (a person can have several tags), people rows with tags and the next date or check-in, the shared floating add button, and an empty state with Add person and Import contacts.
- Title card for each person with Details, Dates, Connections and Notes sections that start collapsed, each with a count. Tappable phone and email links, Checked in today, two-way links with reciprocal relationship labels, and notes and gift ideas.
- Connections tab: an SVG graph of people and their links with tag filters, pan, pinch and button zoom, tap to highlight, and Link people.
- Alerts (shared `AlertsSheet`) for birthdays, anniversaries, custom dates and due or overdue check-ins.
- Offline `.vcf` contact import (vCard 2.1, 3.0 and 4.0) and the browser Contact Picker where available, offering only people with a first and last name and a way to reach them, skipping businesses, spam and duplicates, with a review list before anything is added.
- Deleting a person asks first with the shared `ConfirmSheet`; unlinking, deleting a note, Clear read and imports can be undone from the toast.
- Ranch-arch icon with the Horse Pocket horse head, pastel mint and lavender theme, achievements, backups and Reset.
