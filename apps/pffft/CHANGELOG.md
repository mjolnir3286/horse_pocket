# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.2.2] - 2026-12-24

### Changed

- Levels and Creations from the side menu keep the app header and menu button visible (shared 0.34.0).
- Service worker shell cache `pffft-shell-v11` to `pffft-shell-v12`.

- New app icon: the same glossy blue, red and green balloon animal in Jockey's rounded squircle style, with a dark slate-sky gradient background, a subtle metallic rim and a soft shadow. The PNG icons are rendered from the new `favicon.svg`: the 192/512 icons are transparent outside the squircle, and the maskable icons fill the square with the background and a slightly smaller glyph. Service worker shell cache `pffft-shell-v10` to `pffft-shell-v11`.

## [0.2.1] - 2026-12-23

### Added

- Start screen: tapping a floating balloon pops it with a burst of rubber bits and confetti and the pop sound (when Sound effects are on), and a new balloon floats up from below. Menu buttons keep their own taps.

## [0.2.0] - 2026-12-23

### Added

- Start screen: Pffft! opens on a title screen with Continue, Challenge, Creative, Creations and Options, over a looped animation of drifting party balloons, a bobbing balloon dog and flower, bunting and sparkles. With reduced motion it stays still.
- Continue shows while there are balloons on the Creative workspace or the Challenge level in play, and goes back to them.
- Challenge on the start screen opens Levels, and Creations opens saved creations.
- Music: a bright 16-bar F major amusement-park chiptune loop made with Web Audio, no audio files. It starts on the first tap or key press, plays softer during play, and pauses while the app is hidden.
- Sound effects: pump puffs, squeaks for twists, joins and untwists, pops, and a short fanfare for a star in Challenge, made with Web Audio.
- Options on the start screen: separate Music and Sound effects switches, and Backup and Reset app data in the side menu.
- A Back button in the top left corner of play returns to the start screen.

### Changed

- Back from play returns to the start screen.
- Service worker shell cache `pffft-shell-v8` to `pffft-shell-v9`.

## [0.1.8] - 2026-12-23

### Changed
- Moved to `@hp/shared` 0.33.1.
- Achievements: the line at the top of the Achievements screen is gone.
- Service worker shell cache `pffft-shell-v7` to `pffft-shell-v8`.

### Changed
- Backup file names are now `hp-<app>-YYYY-MM-DD.json` (or `.encrypted.json`), with `@hp/shared` 0.29.2.

## [0.1.7] - 2026-12-22

### Changed

- The build can also target `pffft.horsepocket.com` (subdomain move, #228). The app at `/pffft/` works as before.

## [0.1.6] - 2026-12-21

### Changed
- Upgraded `@hp/shared` to 0.29.1, so the side menu's Reset confirm bar says "All your data will be cleared. Are you sure?", and dropped the `resetDescription` it no longer shows.
- Service worker shell cache `pffft-shell-v6` to `pffft-shell-v7`.

## [0.1.5] - 2026-12-21

- Upgraded `@hp/shared` to 0.28.0 (#417, #419). The header uses the shared `AppChrome`. Pffft! has no tab bar.
- Deleting a saved creation shows an Undo toast with a slim countdown bar that puts it back where it was.
- Clear balloons shows an Undo toast that puts the cleared balloons back in the mode (and Challenge level) they were cleared from.
- The side menu's Reset app data uses the shared toast-style confirm bar.
- Service worker shell cache `pffft-shell-v5` to `pffft-shell-v6`.

## [0.1.4] - 2026-12-21

- Upgraded `@hp/shared` to 0.27.0 (#404).
- Levels and Creations are full-screen views with the pinned top-left `←` arrow.
- Save creation, Start over, and the level result are popups with the pinned top-right circle `X`.
- Service worker shell cache `pffft-shell-v4` to `pffft-shell-v5`.

## [0.1.3] - 2026-12-19

### Changed

- Twisting near an end or another twist on a bubble that's big enough now snaps the twist to the nearest valid spot instead of popping; only twisting a bubble that's already too small to split pops the balloon. The minimum bubble for a fully inflated balloon is slightly smaller, so slicing a full balloon where the highlight starts no longer pops it.
- Full balloons are longer (`MAX_LENGTH` 400 instead of 296), so a one-balloon Dog can be folded. On the nozzle, only the lip stays fixed, and the wall and bend physics bend a long balloon as it reaches the right edge, with a gentle upward lean so it turns up along the right edge.
- Each tap or full stroke of the air pump adds less air (0.12 instead of 0.08 per tap and 0.16 per stroke), about twice the smallest twist bubble, so one pump makes a balloon big enough to pull off and about 8 pumps fill one.

## [0.1.2] - 2026-12-19

### Fixed

- In Challenge mode, the Check button no longer sits under the Clear balloons button.

## [0.1.1] - 2026-12-19

### Changed

- Balloons pop from twists only when a twist would make a bubble smaller than a minimum size, with a larger minimum when blown all the way up. There's no longer a limit on the total number of twists, so a normally inflated balloon holds many well-spaced twists.
- Joining balloons, including folding a balloon back onto itself, never pops a balloon, and twists made by joins don't count toward the twist rule.
- Dropping part of a balloon near one of its own twists snaps the join onto that twist, so an end can be locked to a twist to make a loop.
- Filled balloons are stiffer between twists, while twists stay flexible hinges and less-inflated balloons stay softer.
- Dragging holds only the grabbed spot, which follows the finger with some give, so the rest of the balloon follows with inertia instead of moving all at once.
- The air pump now slides up from the bottom edge of the play area: pull up or tap its peeking handle to use it, and tap the small x on it to slide it back down. The floating pump button is removed.

### Added

- Clear balloons button in the top right corner of the play area.

Service worker shell cache `pffft-shell-v2`.

## [0.1.0] - 2026-12-19

### Added

- First version of Pffft!, a balloon-twisting game, built from `templates/app` on `@hp/shared` 0.25.2 (#337). Service worker cache `pffft-shell-v1`.
- Air pump (the shared floating button with a pump icon): pick a color, drag the balloon's opening onto the nozzle, then tap the pump or drag its handle to add air. Over-inflating pops it.
- Slice off a balloon to twist it; drag a balloon part to move or pose it, and drop it on another balloon (or another part of the same one) to twist them together. Double-tap a twist to undo it. Twists too close together, or too many for the air, pop the balloon. A crowded workspace pops the most-inflated balloon when you pump.
- Creative and Challenge modes in the side menu. Challenge has 9 silhouettes (Snake, Sword, Dog, Heart, Swan, Flower, Crown, Giraffe, Butterfly), Check scoring by shape overlap with a fewer-balloons bonus, stars, best scores and level unlocks. Creative keeps the workspace and has Save creation and Creations.
- Glossy cartoon balloons on a devicePixelRatio-scaled 2D canvas, with pop bursts.
- Backups include creations and Challenge progress. Achievements (not in backups).
- Balloon-animal icon (blue, red and green) in the Horse Pocket frame, for the favicon, PWA icons and Portal tile.
