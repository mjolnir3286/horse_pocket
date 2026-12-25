# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.2.10] - 2026-12-24

### Changed

- Oxblood and brushed steel colors, matching the horseshoe icon: oxblood accent (`#a8445a` dark, `#7a2436` light) with white text on accent fills, and brushed steel (`#c9d0da` dark, `#4a5564` light) for tags, section titles, and the graph's lines to Me. Person and tag colors are deeper, with white initials: teal, purple, blue, orange, rose, and gold. Saved color choices keep working.
- The Tags manager from the side menu keeps the app header, menu button, and tabs visible (shared 0.34.0).
- Service worker shell cache `stable-shell-v11` to `stable-shell-v12`.

- New app icon: a steel horseshoe in Jockey's rounded squircle style, with a dark gradient background, a subtle metallic rim and shaded depth. The PNG icons are rendered from the new `favicon.svg`: the 192/512 icons are transparent outside the squircle, and the maskable and apple-touch icons fill the square with the background and a slightly smaller glyph. Service worker shell cache `stable-shell-v10` to `stable-shell-v11`.

## [0.2.9] - 2026-12-23

### Changed
- Moved to `@hp/shared` 0.33.1.
- Achievements: the line at the top of the Achievements screen is gone.
- Service worker shell cache `stable-shell-v9` to `stable-shell-v10`.

### Changed
- Backup file names are now `hp-<app>-YYYY-MM-DD.json` (or `.encrypted.json`), with `@hp/shared` 0.29.2.

## [0.2.8] - 2026-12-23

### Changed
- Moved to `@hp/shared` 0.33.0.
- Tag management is gathered in the menu: **Tags** now opens the shared full-screen tags manager, with a New tag row and Rename, Color, and Delete buttons on each tag. Deleting a tag still takes it off everyone and offers Undo.
- Removed the **Edit tags** button next to Tags in Edit person. Tags are still picked there as before.
- Custom fields and Custom dates keep their current manager.
- Help: **Manage** now says Tags is in the menu.
- Service worker shell cache `stable-shell-v8` to `stable-shell-v9`.

## [0.2.7] - 2026-12-23

### Changed
- The person card's collapsible sections now come from `@hp/shared` 0.32.0. They look and work the same. Service worker shell cache `shell-v7` to `shell-v8`.

## [0.2.6] - 2026-12-22

### Changed

- The build can also target `stable.horsepocket.com` (subdomain move, #228). The app at `/stable/` works as before.

## [0.2.5] - 2026-12-22

### Changed

- Contact import reads titles and ranks. A .vcf card's name prefix, or its TITLE when there's no prefix, goes in Title. A title or rank at the start of a name, such as "SGT John Smith", "Dr. Jane Doe" or "Maj. Gen. John Smith", moves into Title instead of becoming the first name, both from a .vcf file and from phone contacts. Mr, Mrs, Ms, Miss and Dr match the Title choices. An update fills a person's Title only when it's blank. The import review shows the title before the name.
- Service worker shell cache `stable-shell-v6` to `stable-shell-v7`.

## [0.2.4] - 2026-12-22

### Changed

- Import contacts in the + button's mini add card now opens a second step inside the same card, with From phone (in browsers that can pick phone contacts) and Choose file, instead of an empty full-screen step. A Back arrow in the card header, and Back, return to Add person / Import contacts; the X, Escape and a backdrop tap close the card. Once contacts are read, the review opens. The empty People tab's Import contacts opens the card on this step.
- Service worker shell cache `stable-shell-v5` to `stable-shell-v6`.

## [0.2.3] - 2026-12-22

### Changed

- Relationship to me, the Connection relationship box, and Add field / Add date use their own suggestion list instead of the browser's `<datalist>`, which some Android browsers showed as a dead arrow or blank pills above the keyboard. Suggestions open on focus or typing, filter as you type, and close on selection, blur or Escape.
- Title is a dropdown: None, Mr., Mrs., Ms., Miss, Dr. or Custom…. Custom… shows a text box for any other title, and a saved title that isn't one of the choices opens as Custom… so it stays.
- Edit person shows the person's name as its pinned title, with a pencil button in the header that opens First name and Last name. Add person still shows First name and Last name right away.
- Contact import offers any contact with a name, including one-word, joke, "spam"-style and company names, with or without a phone, email or address. Only contacts with no name are skipped. Matching contacts still merge-add missing info.
- The floating + button opens a mini add card like Shed's, with Add person and Import contacts. Import contacts moved out of the side menu into this card; the empty People tab still offers it too.
- Service worker shell cache `stable-shell-v4` to `stable-shell-v5`.

## [0.2.2] - 2026-12-21

### Changed
- Upgraded `@hp/shared` to 0.29.1, so the side menu's Reset confirm bar says "All your data will be cleared. Are you sure?", and dropped the `resetDescription` it no longer shows.
- Service worker shell cache `stable-shell-v3` to `stable-shell-v4`.

## [0.2.1] - 2026-12-21

### Changed

- The Connections graph fills the space between the header and the tab bar, with no title row or card frame. Tag filters float along the top, and zoom in, zoom out and fit-to-screen float stacked in the bottom-left corner. A round link icon button in the bottom-right corner opens Link people, replacing the Link people button. The graph is fitted and centered in the area clear of these controls.
- Service worker shell cache `stable-shell-v2` to `stable-shell-v3`.

## [0.2.0] - 2026-12-21

### Changed

- Upgraded `@hp/shared` to 0.29.0. Tags, Custom fields and Custom dates use the shared `ItemManagerSheet`, from the side menu or right inside Edit person.
- Edit person is a full-screen view (shared `FullScreenView`: pinned back arrow, pinned Delete / Cancel / Save, the page behind locked, Back closes it) with Details, Info, Important dates, Connections and Notes.
- Info holds custom fields (field name and text) in place of the fixed Workplace, Favorites, Sizes and Allergies fields; Important dates holds Birthday and custom dates in place of the fixed Anniversary. Fields and dates marked Default show on everyone.
- Tags are managed with colors (Family, Friends and Work to start); renaming or deleting a tag follows everyone who has it, with Undo on delete.
- Connections in Edit person: Relationship to me, the linked people, and a search-and-add row (name autocomplete plus relationship) that stays below the list. Saving keeps both people's links in sync.
- The Connections graph puts you (Me, or your name) in the middle with a ring, a line to each person labeled with their relationship to you, and links between people drawn as their own lines.
- Title card sections: Details, Info, Important dates, Connections and Notes, each with an icon-only edit button on the header line (a link icon on Connections).
- Notes are plain notes: the Note / Gift idea switch is gone.
- `.vcf` import keeps one entry per phone number (+15559678444 and (555) 967-8444 are the same) and per email (ignoring case).
- `.vcf` import offers a contact who matches someone already in Stable (same first and last name) as an update when it adds missing phones, emails, address, birthday, workplace, anniversary, tags or notes. Updates never overwrite existing values, and a match with nothing new is left out. Contacts repeated in one file are combined.
- Search also matches custom fields, custom dates and relationship to you.
- New wrought-iron ranch arch icon: slim posts and arch rails rising into a round medallion that frames the Horse Pocket horse head.
- Data from 0.1.0 moves forward on load and on backup import: Workplace, Favorites, Sizes and Allergies become custom fields, Anniversary and older custom dates become custom dates, and gift ideas become notes starting "Gift idea:". Backup data version 2; version 1 backups still import.
- Service worker shell cache `stable-shell-v1` to `stable-shell-v2`.

### Added

- First version (#387), built from `templates/app` on `@hp/shared` 0.28.0. Service worker cache `stable-shell-v1`.
- People tab: search, Family, Friends, Work and custom tag filters (a person can have several tags), people rows with tags and the next date or check-in, the shared floating add button, and an empty state with Add person and Import contacts.
- Title card for each person with Details, Dates, Connections and Notes sections that start collapsed, each with a count. Tappable phone and email links, Checked in today, two-way links with reciprocal relationship labels, and notes and gift ideas.
- Connections tab: an SVG graph of people and their links with tag filters, pan, pinch and button zoom, tap to highlight, and Link people.
- Alerts (shared `AlertsSheet`) for birthdays, anniversaries, custom dates and due or overdue check-ins.
- Offline `.vcf` contact import (vCard 2.1, 3.0 and 4.0) and the browser Contact Picker where available, offering only people with a first and last name and a way to reach them, skipping businesses, spam and duplicates, with a review list before anything is added.
- Deleting a person asks first with the shared `ConfirmSheet`; unlinking, deleting a note, Clear read and imports can be undone from the toast.
- Ranch-arch icon with the Horse Pocket horse head, pastel mint and lavender theme, achievements, backups and Reset.
