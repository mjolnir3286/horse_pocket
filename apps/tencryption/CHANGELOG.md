# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.3.1] - 2026-12-24

### Changed

- New app icon: the same artwork in Jockey's rounded squircle style, with a dark gradient background, a subtle metallic rim and shaded depth. The PNG icons are rendered from the new `favicon.svg`: the 192/512 icons are transparent outside the squircle, and the maskable icons fill the square with the background and a slightly smaller glyph. Service worker shell cache `tencryption-shell-v11` to `tencryption-shell-v12`.

## [0.3.0] - 2026-12-23

### Added

- Start screen: Tencryption opens on a title screen with Continue, Files, Daily, Notebook and Options, over a looped animation of turning cipher rotors, scrolling ciphertext and dim pulsing lamps. With reduced motion it stays still.
- Continue shows while a run is under way and opens the next file to crack.
- Daily on the start screen shows whether today's puzzle is solved.
- Music: a moody 16-bar D minor chiptune loop made with Web Audio, no audio files. It starts on the first tap or key press, plays softer while solving a puzzle, and pauses while the app is hidden.
- Options on the start screen: separate Music and Sound effects switches, the run seed (copy or change), and Backup and Reset app data in the side menu.

### Changed

- Back from Files, Daily, Notebook or an open file returns to the start screen. The tabs show once a section is open.
- The header speaker button is gone; Sound effects is in Options. The saved `sound` setting carries over as Sound effects.
- Service worker shell cache `tencryption-shell-v10` to `tencryption-shell-v11`.

## [0.2.7] - 2026-12-22

### Changed
- Backup file names are now `hp-<app>-YYYY-MM-DD.json` (or `.encrypted.json`), with `@hp/shared` 0.29.2.

## [0.2.6] - 2026-12-22

### Changed

- The build can also target `tencryption.horsepocket.com` (subdomain move, #228). The app at `/tencryption/` works as before.

## [0.2.5] - 2026-12-21

### Changed
- Upgraded `@hp/shared` to 0.29.1, so the side menu's Reset confirm bar says "All your data will be cleared. Are you sure?", and dropped the `resetDescription` it no longer shows.
- Service worker shell cache `tencryption-shell-v9` to `tencryption-shell-v10`.

## [0.2.4] - 2026-12-21

- Upgraded `@hp/shared` to 0.28.0 (#417, #419). The header, sound button and tab bar use the shared `AppChrome`.
- Clear all on a substitution or frequency puzzle shows an Undo toast with a slim countdown bar that puts the cleared guesses and the selected letter back.
- The side menu's Reset app data uses the shared toast-style confirm bar.
- Service worker shell cache `tencryption-shell-v8` to `tencryption-shell-v9`.

## [0.2.3] - 2026-12-21

- Upgraded `@hp/shared` to 0.27.0 (#404).
- Change seed and "What you just did" are popups with the pinned top-right circle `X`.
- The intro and the title reveal lock scrolling behind them, and Back leaves them like Skip or Continue.
- Service worker shell cache `tencryption-shell-v7` to `tencryption-shell-v8`.

## [0.2.2] - 2026-12-20

### Added

- Play again: the solved card of any cracked file, bonus file or daily has a Play again button that restarts that puzzle without changing saved progress or the seed. Replaying File 10 doesn't play the title reveal again; it stays replayable from the Notebook.
- Clear all: substitution and frequency puzzles (Files 2 and 3, substitution and frequency dailies) get a small Clear all button at the right of the docked A–Z keyboard's status line. It removes every letter entered, keeps the recovered letters, and is disabled until a letter is entered. The keyboard's eraser key still clears only the selected letter. Service worker cache `tencryption-shell-v7`.

## [0.2.1] - 2026-12-20

### Changed

- Vigenère wheels (File 5 and breaking dailies): the wheels are one horizontal row of vertical combination-lock dials (wheel number, +, letter, −) under a slimmer wheel-count bar, and cipher rows are tighter on phones, so the cipher and all the dials fit on screen together. Each wheel up to 7 now has its own color on the dials and the matching cipher letters. Service worker cache `tencryption-shell-v6`.

## [0.2.0] - 2026-12-20

### Added

- Files 5–10 (#20): Breaking Vigenère with an unknown key length (3–5) and a wheel count to set, Transposition (column grid), Deception (envelopes and station rules), XOR and a reused one-time pad (crib dragging), Key exchange (tiny Diffie–Hellman, Eve's brute force, and a swapped key caught by its fingerprint), and a three-stage Finale. Each has free hints and a "What you just did" note. Service worker cache `tencryption-shell-v5`.
- Title reveal after File 10: HORSE POCKET, the machine's key, and each letter's shift adding up to TENCRYPTION, with reduced motion support; replayable from the Notebook once File 10 is cracked.
- Bonus files, open from the start: Hashing (spot the altered copy, then a toy-hash collision) and Steganography (an Inspector lens over a cover memo). Saved as `bonusDone`, data version 2; 0.1.x saves and backups load unchanged.
- Toolbox: a Key length tool (index of coincidence for key lengths 2–7 and repeat spacing) beside Frequency on every intercept-strip puzzle.
- Toolbox: a collapsible kit, closed by default, on every file and daily. It holds the Frequency counter, which a tap on a bar uses to pick that letter on substitution and frequency puzzles and which is read-only on Caesar and Vigenère puzzles. Service worker cache `tencryption-shell-v4`.

### Changed

- Dailies draw from eight kinds: Caesar, substitution, frequency, Vigenère, breaking Vigenère, transposition, hashing and steganography. Every date's daily differs from the one 0.1.x made.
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
