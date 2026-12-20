# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- First version of Pffft!, a balloon-twisting game, built from `templates/app` on `@hp/shared` 0.25.2 (#337). Service worker cache `pffft-shell-v1`.
- Air pump (the shared floating button with a pump icon): pick a color, drag the balloon's opening onto the nozzle, then tap the pump or drag its handle to add air. Over-inflating pops it.
- Slice off a balloon to twist it; drag a balloon part to move or pose it, and drop it on another balloon (or another part of the same one) to twist them together. Double-tap a twist to undo it. Twists too close together, or too many for the air, pop the balloon. A crowded workspace pops the most-inflated balloon when you pump.
- Creative and Challenge modes in the side menu. Challenge has 9 silhouettes (Snake, Sword, Dog, Heart, Swan, Flower, Crown, Giraffe, Butterfly), Check scoring by shape overlap with a fewer-balloons bonus, stars, best scores and level unlocks. Creative keeps the workspace and has Save creation and Creations.
- Glossy cartoon balloons on a devicePixelRatio-scaled 2D canvas, with pop bursts.
- Backups include creations and Challenge progress. Achievements (not in backups).
- Balloon-animal icon (blue, red and green) in the Horse Pocket frame, for the favicon, PWA icons and Portal tile.
