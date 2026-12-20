# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Toolbox: a collapsible kit, closed by default, on every file and daily. It holds the Frequency counter, which a tap on a bar uses to pick that letter on substitution and frequency puzzles and which is read-only on Caesar and Vigenère puzzles. Service worker cache `tencryption-shell-v4`.

### Changed

- File 3 and frequency dailies: the Frequency counter is no longer pinned above the swap board; it is in the Toolbox. Service worker cache `tencryption-shell-v4`.

### Fixed

- Files 2 and 3 and substitution or frequency dailies: after a letter is assigned, the selection moves on to the next unsolved letter in the message, left to right, instead of following the letter picker's order. Service worker cache `tencryption-shell-v3`.

## [0.1.1] - 2026-12-20

### Changed

- Files 2 and 3 and substitution or frequency dailies: the A–Z letter picker is pinned at the bottom of the screen, just above the tab bar on phones, in a compact 3-row layout with a one-line "Assigning" strip, so letters can be assigned without scrolling. Service worker cache `tencryption-shell-v2`.

## [0.1.0] - 2026-12-20

### Added

- First version (MVP, #20), built from `templates/app` on `@hp/shared` 0.25.2. Service worker cache `tencryption-shell-v1`.
- Opening intro: HORSE POCKET feeds through the cipher machine and comes out as TENCRYPTION, with Skip and Continue, and reduced motion support.
- Files 1–4: Caesar shift wheel, substitution swap board, frequency-analysis letter counter, and Vigenère wheel bank, with short in-world briefs, free escalating hints, and an optional "What you just did" explainer after each solve.
- Daily puzzle seeded from the local date, with the days solved tracked.
- Field Notebook tab that fills in as files are cracked.
- Visible, copyable run seed; type a friend's seed or pick a random one to start a new run.
- Light synthesized Web Audio ticks, on by default, with a mute toggle in the header.
- Intercept-dossier look in light and dark, and a cipher-dial icon in the clipped-corner frame.
