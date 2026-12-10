# Changelog

All notable changes to Turn are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.2.0] - 2026-12-10

### Added

- Spinner: swipe across the wheel in any direction to spin it. Pointer events on the wheel; a swipe of at least `SWIPE_MIN_PX` (24 px) starts a spin that turns the way the finger moved along the edge (sign of the cross product of the vector from the wheel center to the touch point and the swipe vector, `swipeSpinDirection`). `spinRotation` takes a direction; counter-clockwise spins go back 5 or more turns to the same landing spot. The winner is still the fair `randomIndex` pick, the spin is still 4.2 s, swipes are ignored while spinning, and the Spin button still turns clockwise. `touch-action: none` is set on the wheel only.

### Fixed

- Spinner: after a spin, the rotated square SVG disc grew its bounding box past the wheel. That overflow widened the page, and on phones the browser grew the layout viewport to fit, which moved the fixed bottom tab bar below the visible screen. The disc is now in a `.wheel-clip` wrapper (`overflow: hidden`, round). Service worker cache `turn-shell-v2`.

- A d20 showing its 2 face replaces the tilted die in the app icon (favicon, PWA and apple-touch icons) and the portal tile, in the same clipped-corner frame.
- Menu setting **Vibrate when a roll or spin lands**, off by default. It is saved with Turn's data, included in backups, cleaned on import, and cleared by Reset.
- Turn 0.1.0, a dice roller and wheel spinner, built from `templates/app` on `@hp/shared` 0.15.0 (#158).
- Tabletop: d2, d4, d6, d8, d10, d12, d20 and d100 (two d10s, tens and ones). Each die opens a full-screen roll card with a flat 2D tumble (about 1.5 s: bounce, shadow, flickering numbers, rocking, then a pop on landing). A d20 shows a one-time gold "Critical success" shine on 20 and a red "Critical failure" on 1.
- Groups: + and − on each die card with a count badge, up to 10 dice. The summary bar ("2d6 + 1d8") has Roll and Clear. A group result shows each value and the total; a d20 in the group still gets its shine.
- The last result shows on each die card and on the summary bar. It is kept in memory only, never saved or backed up.
- Shake to roll: off on every open, turned off when the app is hidden. A shake rolls the open card, else the group, else nothing, with a jolt threshold and a 1.2 s cooldown.
- Spinner: the wheel, Spin and Edit. Edit (the shared `ModalSheet`) has saved lists (load, rename, delete), entry fields with suggestions from earlier entries, and Save list. Up to 12 entries; lists of 2 to 5 repeat and alternate to 6 to 10 slices. The winner is picked first, then the wheel lands inside one of its slices. The last list stays on the wheel.
- Every result uses `randomIndex` from `@hp/shared` (`crypto.getRandomValues` with rejection sampling). No sound; an optional short vibration on landing where supported. With reduced motion, results show at once.
- Saved data in the `turn_data` IndexedDB database, covered by Reset app data and backup export/import. No network calls; the CSP allows only the app's own files. Service worker cache `turn-shell-v1`.
