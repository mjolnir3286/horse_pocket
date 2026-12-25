# Changelog

All notable changes to Turn are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.8.1] - 2026-12-24

### Changed

- Rose accent, matching the app icon: `#e29aa6` in dark mode with dark text on accent fills, `#9c4a58` in light mode.
- Service worker shell cache `turn-shell-v31` to `turn-shell-v32`.

- New app icon: the same artwork in Jockey's rounded squircle style, with a dark gradient background, a subtle metallic rim and shaded depth. The PNG icons are rendered from the new `favicon.svg`: the 192/512 icons are transparent outside the squircle, and the maskable and apple-touch icons fill the square with the background and a slightly smaller glyph. Service worker shell cache `turn-shell-v30` to `turn-shell-v31`.

## [0.8.0] - 2026-12-24

### Added
- d100 Slot: a **Slot** switch on the d100 roll screen turns it into a 3-reel slot machine (001 to 100) with a pull lever on the right. Drag the lever down, tap it, or press Space or Enter to roll. The reels stop right to left, ones first and hundreds last, with an extra beat before the hundreds reel when it lands on 100. Tap the reels while they spin to settle them early. A 100 lights up the cabinet's marquee lights and shows "Jackpot!". Pulls and Jackpots are counted under the machine, saved and included in backups. Off each time the d100 opens. With reduced motion the result shows at once and the lights glow steadily.
- Service worker shell cache `turn-shell-v29` to `turn-shell-v30`.

### Changed
- Vibration is on by default. Turning it off or on in the menu is saved and kept across reloads.

## [0.7.9] - 2026-12-23

### Fixed
- d100: the tens and ones d10s each tumble on their own center with their own shadow, instead of the pair spinning around a shared midpoint.
- Service worker shell cache `turn-shell-v28` to `turn-shell-v29`.

## [0.7.8] - 2026-12-23

### Changed
- Moved to `@hp/shared` 0.33.1.
- Achievements: the line at the top of the Achievements screen is gone.
- Service worker shell cache `turn-shell-v27` to `turn-shell-v28`.

## [0.7.7] - 2026-12-22

### Changed
- Backup file names are now `hp-<app>-YYYY-MM-DD.json` (or `.encrypted.json`), with `@hp/shared` 0.29.2.

## [0.7.6] - 2026-12-22

### Changed

- The build can also target `turn.horsepocket.com` (subdomain pilot, #228). The app at `/turn/` works as before.

## [0.7.5] - 2026-12-22

### Changed

- Removed styles that duplicated `@hp/shared`; nothing looks different.
- Service worker shell cache `turn-shell-v26` to `turn-shell-v27`.

## [0.7.4] - 2026-12-21

### Changed
- Upgraded `@hp/shared` to 0.29.1, so the side menu's Reset confirm bar says "All your data will be cleared. Are you sure?", and dropped the `resetDescription` it no longer shows.
- Service worker shell cache `turn-shell-v25` to `turn-shell-v26`.

## [0.7.3] - 2026-12-21

- Upgraded `@hp/shared` to 0.28.0 (#417, #419). The header and tab bar use the shared `AppChrome`.
- Deleting a saved list, Clear entries in the wheel editor, and Clear on the dice group show Undo toasts with a slim countdown bar. Undo puts the list back where it was, the entries back as they were (blank fields included), or the dice and the group's Last total back.
- The side menu's Reset app data uses the shared toast-style confirm bar.
- Service worker shell cache `turn-shell-v24` to `turn-shell-v25`.

## [0.7.2] - 2026-12-21

### Changed

- Upgraded `@hp/shared` to 0.27.0 (#404).
- The roll card uses the shared `FullScreenView` with the icon-only pinned top-left `←` arrow. Back closes it.
- Spinner: the Edit button is a pencil icon beside Spin, and the header Edit button is gone.
- Edit the wheel is a full-screen view with a single-line Saved lists dropdown that fills the list name and entries, and a pinned bottom bar with Save list, Delete, and Clear entries icon buttons plus Done.
- Service worker shell cache `turn-shell-v23` to `turn-shell-v24`.

## [0.7.1] - 2026-12-20

### Fixed

- d6 Yacht: tapping or shaking to roll with all 5 dice held no longer uses up a roll. Tapping or shaking after roll 3 no longer starts a new turn. An **End turn** button, shown once a roll has landed, starts a fresh turn after roll 1, 2 or 3, and the "Tap to start a new turn" line is gone. Service worker shell cache `turn-shell-v22` to `turn-shell-v23`.

## [0.7.0] - 2026-12-19

### Added
- The d6 roll screen has a **Yacht** switch, styled like the d2 switches. When on, it rolls 5 d6 for up to 3 rolls a turn. After roll 1 or 2, tap a die to hold it out of the next roll, and tap outside the dice to roll. The turn doesn't reset by itself after roll 3: the hand stays until a tap starts a fresh turn, and the next tap rolls. The bottom shows the Yacht hands made, plus close targets on rolls 1 and 2. Turning Yacht off or leaving the d6 starts fresh. It starts off each time the screen opens and isn't saved (#367). Service worker shell cache `turn-shell-v21` to `turn-shell-v22`.

- Upgraded `@hp/shared` to 0.25.2, so Export can offer Save file or Share on devices that can share files.

## [0.6.1] - 2026-12-19

### Changed
- With Heads/Tails on, the single d2 coin shows the Horse Pocket horse head for Heads and a horse tail for Tails instead of the words. The screen-reader result still says `Rolled Heads` or `Rolled Tails`.
- The d2 rolls with a vertical end-over-end coin flip and a small toss, instead of the tumble the other dice use. Reduced motion still shows the result at once. Service worker shell cache `turn-shell-v19` to `turn-shell-v20`.

- Upgraded `@hp/shared` to 0.25.1.

## [0.6.0] - 2026-12-19

- Upgraded `@hp/shared` to 0.25.0, so the menu backup buttons read Export and Import.
### Added
- The single d2 roll screen has a **Heads/Tails** switch beside **Stats**. When on, the coin, the d2 stats line, and the screen-reader result read Heads (1) or Tails (2). It starts off each time the screen opens and isn't saved, like Stats. Group rolls and the Tabletop cards stay numeric (#338). Service worker shell cache `turn-shell-v14` to `turn-shell-v15`.

- Upgraded `@hp/shared` to 0.24.0, so About no longer links to the retired Data Collection page (#261).

### Changed
- Help no longer mentions Achievements, so they stay a surprise behind the locked menu entry (#327).
- Upgraded `@hp/shared` to 0.23.0 for aligned shared chrome, reduced-motion coverage, and shared sheet/layout styles (#264, #231).
- Updated shared and Turn in-app wording (About intro and disclaimer, first-visit notice, Help intro + GitHub Discussions link, menu data/storage lines, Critical Success/Failure hints, manifest description, removed Lucide credit) and upgraded `@hp/shared` to 0.22.0 (#240, #246, #214).

## [0.5.1] - 2026-12-17

### Changed

- The header **Install** button is removed; Install stays in the side menu (#330). Service worker shell cache `turn-shell-v11` to `turn-shell-v12`.

## [0.5.0] - 2026-12-16

### Changed

- Saved data is stored one record per saved list (`lists`), with the wheel, recent entries, settings and d20 counters one record each in `fields` (#266). Database `turn_data` version 3. The first start moves the old one-document `data` store once with `splitDocStore` (`@hp/shared` 0.19.0): new records are written in one transaction and checked to load back exactly as before, and only then is the old document deleted. If anything fails, the old document stays, the app shows its can't-open screen, and the next start tries again. Backups are unchanged (data version 1).

### Fixed

- Two open tabs no longer overwrite each other's changes (#152): saves write only what changed, and a tab reloads when another tab saves.

### Added

- `licenses.txt` in the build with the license notices of the bundled packages (#248).

Service worker shell cache `turn-shell-v10` to `turn-shell-v11`.


## [0.4.1] - 2026-12-16

### Fixed

- Phones: after swiping sideways on the bottom tab bar to change tabs, the next tap on a tab now selects it (`@hp/shared` 0.18.0, #295). Service worker shell cache `turn-shell-v9` to `turn-shell-v10`.

## [0.4.0] - 2026-12-16

### Changed

- Pinned top title bar (`@hp/shared` 0.17.0, #286): the title bar with the menu and the link back to Horse Pocket stays at the top while the page scrolls. Service worker shell cache `turn-shell-v8` to `turn-shell-v9`.

### Added

- d2 stats and d20 critical counters (#250): the d2 roll screen has a **Stats** switch that shows how many 1s and 2s were rolled and their percentages, colored green when both are above 48%, amber when one is at or below 48%, and red when they differ by 5 points or more. Stats are in memory only and clear and switch off when the d2 screen closes (and when the switch is turned off). The d20 roll screen shows saved counters of critical successes (natural 20) and critical failures (natural 1), in gold and red; only single d20 rolls count, not d20s in a group. The counters are a new `d20Crits` field in the saved data document, kept by `sanitizeData`, so they are covered by backup export/import and Reset app data. Data saved before this change loads unchanged, with both counters at 0; `DATA_VERSION` stays 1. Service worker cache `turn-shell-v6`.

### Changed

- Tabletop dice group: the **Clear** button shows the shared red trash icon (`trash-delete-btn`) instead of an X, with the same label and behavior (#264). Service worker shell cache bumped to `turn-shell-v8`.
- Moved to `@hp/shared` 0.16.0 (#264). Edit the wheel no longer has a close X; the bottom **Done** button is the one way to finish, and it is disabled below 2 entries through the shared `dismissDisabled` option instead of the earlier workaround. Escape and a tap outside still close the sheet.
- Saved-list deletes and entry removes in Edit the wheel use the shared red trash button (`TrashDeleteButton`). The entry remove button was an X before.
- Service worker shell cache bumped to `turn-shell-v7`.
- Spinner wheel fixes (part of #246): the "Add at least 2 entries with Edit." line under the wheel is gone, and **Done** in Edit the wheel stays disabled until the wheel has at least 2 entries (the header X still closes the sheet; shared `ModalSheet` has no disabled option, so the button is switched from `EditListSheet`). On a start with nothing saved (first visit, or after Reset app data), the wheel shows the starter list **Foods** (Pizza, Burgers, Pasta, Wings, Tacos, Sushi), and **Saved lists** holds **Foods** and **Odds/Evens** (Odd, Even). Any saved data is loaded as before, unchanged. No data shape change (`DATA_VERSION` 1). Service worker cache `turn-shell-v5`.
- The app icon (favicon, PWA and apple-touch icons) uses a bold red/coral palette instead of the template periwinkle. Service worker cache `turn-shell-v4`.

## [0.3.0] - 2026-12-10

### Added

- Achievements (#220), using the shared module from #184 (`@hp/shared` 0.15.0). Eight one-time unlocks: **Let It Roll** (first dice roll), **Round We Go** (first wheel spin), **Shake It Up** (first shake to roll), **Flick** (first swipe spin), **Listed** (first wheel list saved), **Critical Success** and **Critical Failure** (a natural 20 or 1 on a single d20 rolled by itself; a d20 in a multi-die roll never counts), and **Fully Loaded** (a wheel filled to the 12-entry max). The side menu gets the shared Achievements entry (locked until the first one), the shared screen and the quiet toast with its off switch. Trigger rules are pure logic in `src/lib/achievements.ts`, with tests.
- The `turn_data` IndexedDB database goes from version 1 to 2 to add the `achievements` store. The upgrade only creates missing stores, so saved lists and settings stay. Achievements are not in backups; Reset deletes the database and clears them. Fully Loaded only counts the user's own edit in the wheel editor; a backup import, or the data loaded at start, never unlocks it, even with a full wheel.
- Roll source (#224 review): a shake request that is refused because a roll is still animating no longer leaves a shake label, so the next tap can't earn Shake It Up (`src/lib/rollSource.ts`, tested).
- Service worker cache `turn-shell-v2` to `turn-shell-v3`.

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
