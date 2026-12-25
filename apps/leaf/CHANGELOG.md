# Changelog

## [Unreleased]

## [0.2.2] - 2026-12-24

### Changed

- New app icon: the same artwork in Jockey's rounded squircle style, with a dark gradient background, a subtle metallic rim and shaded depth. The PNG icons are rendered from the new `favicon.svg`: the 192/512 icons are transparent outside the squircle, and the maskable icons fill the square with the background and a slightly smaller glyph. Service worker shell cache `leaf-shell-v15` to `leaf-shell-v16`.

## [0.2.1] - 2026-12-24

### Changed
- Moved to `@hp/shared` 0.33.3.
- Quiz cards: a Reshuffle icon and a ... menu sit in the top-right corner. The ... menu has Export, Edit, and Delete. The row of buttons under each quiz is gone.
- Bank cards: a ... menu in the top-right corner has Edit, Share, Save file, and Delete. The row of buttons under each bank is gone.
- Share on a bank, from its ... menu or the opened bank's header, opens the share sheet directly, or saves the file where sharing files isn't supported. Save file is separate. The Save file / Share panel is gone, so it no longer stays open when a bank is reopened. The opened bank's header shows Share and Save file as icons next to Import.
- Service worker shell cache `leaf-shell-v14` to `leaf-shell-v15`.

## [0.2.0] - 2026-12-23

### Added
- Banks: Share on a bank card and in a bank's header replaces Export, like Share on Couch and Loft lists. Where files can be shared it offers Save file or Share; otherwise it saves the file. Shared bank files are named `hp-leaf-bank-<name>-YYYY-MM-DD.json` and hold the bank's questions without flags or scores.

### Changed
- Importing into a bank, or importing a bank whose name matches an existing bank, adds only the questions that bank doesn't have yet (same question text and choices, ignoring case and spacing). Existing questions, flags, and stats stay as they are. The message says how many questions were added or imported, and how many were already in the bank or skipped.
- Service worker shell cache `leaf-shell-v13` to `leaf-shell-v14`.

## [0.1.9] - 2026-12-23

### Changed
- Moved to `@hp/shared` 0.33.1.
- Achievements: the line at the top of the Achievements screen is gone.
- Service worker shell cache `leaf-shell-v12` to `leaf-shell-v13`.

## [0.1.8] - 2026-12-22

### Changed
- Backup file names are now `hp-<app>-YYYY-MM-DD.json` (or `.encrypted.json`), with `@hp/shared` 0.29.2.

## [0.1.7] - 2026-12-22

### Changed

- The build can also target `leaf.horsepocket.com` (subdomain move, #228). The app at `/leaf/` works as before.

## [0.1.6] - 2026-12-21

### Changed
- Upgraded `@hp/shared` to 0.29.1, so the side menu's Reset confirm bar says "All your data will be cleared. Are you sure?", and dropped the `resetDescription` it no longer shows.
- Service worker shell cache `leaf-shell-v11` to `leaf-shell-v12`.

## [0.1.5] - 2026-12-21

- Upgraded `@hp/shared` to 0.28.0 (#417, #419). The header, the Quiz, Banks and Results search bars, and the tab bar use the shared `AppChrome`, so the header divider still hides above the search bar on each tab.
- Deleting a bank or a quiz asks first with the shared toast-style confirm bar (circle X and check).
- Deleting a question or a result shows an Undo toast with a slim countdown bar. Undo puts the question back in its bank, its quizzes and its stats, or the result back where it was.
- The side menu's Reset app data uses the shared toast-style confirm bar.
- Service worker shell cache `leaf-shell-v10` to `leaf-shell-v11`.

## [0.1.4] - 2026-12-21

- The header's bottom divider no longer shows above the Quiz, Banks, and Results header search bars.
- Service worker shell cache `leaf-shell-v9` to `leaf-shell-v10`.

## [0.1.3] - 2026-12-21

- Upgraded `@hp/shared` to 0.27.0 (#404).
- An opened question bank is a full-screen view with the pinned top-left `←` arrow, Import and Export in the top bar, and its search.
- Quiz and flashcard sessions stay inside the tab, with an icon-only `←` arrow pinned at the top and Previous / Next (Finish) pinned at the bottom. Back leaves the session and returns to the list.
- The question editor and quiz editor are full-screen views with the pinned `←` arrow and Cancel / Save pinned at the bottom.
- Start quiz, the bank name dialog, Import, and the New quiz and Add bank choosers are popups with the pinned top-right circle `X`.
- The shared header search is on the Quiz, Banks, and Results lists, hidden while a list is empty or a session is open.
- Service worker shell cache `leaf-shell-v8` to `leaf-shell-v9`.

## [0.1.2] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.2, so Export can offer Save file or Share on devices that can share files.

## 0.1.1

- Banks: the + button on the Banks tab now offers New bank or Import, replacing the separate Import button at the top of the Banks list. Import inside an opened bank is unchanged.
- Service worker shell cache `leaf-shell-v6` to `leaf-shell-v7`.
- Upgraded `@hp/shared` to 0.25.1.
- Flashcards: multiple choice and select many cards show the answer options on the question side; the answer side shows the correct answer(s) and explanation.
- Question editor: switching between Multiple choice, Select many, and True / False keeps entered choices, marked answers, and the explanation.
- Banks: the flag on each question in a bank's list is a one-tap flag/unflag button.
- Results: added spacing between the quiz name and the date line.
- Added per-question stats (attempts, misses, last missed) from graded Study and Exam sessions, included in backups; older data and backups without stats still load.
- Quiz tab + now offers Auto: Most Missed, Auto: Random (optional bank selection and question count), and Custom. Most Missed quizzes redraw from current stats when started. The quiz form supports Most missed selection.
- Service worker shell cache `leaf-shell-v4` to `leaf-shell-v5`.

## 0.1.0

- Upgraded `@hp/shared` to 0.25.0, so the menu backup buttons read Export and Import.

- Initial Leaf MVP: Study Mode, Exam Mode, Flashcards with optional 5s/10s auto-advance, question banks, manual entry/editing, Flag for review, order-dependent answer detection, select-many all-or-nothing and partial credit scoring, JSON import/export with Copy AI instructions, starter bank, and Results with Retry missed.
