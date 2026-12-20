# Changelog

## [Unreleased]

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
