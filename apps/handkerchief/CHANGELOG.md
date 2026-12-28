# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.2.2] - 2026-12-28

### Changed

- The Portal tile opens `https://handkerchief.horsepocket.com/` directly. GitHub Pages no longer serves `/handkerchief/`.

## [0.2.1] - 2026-12-25

### Changed

- The Studio card for building pieces is called Block Builder, matching its editor, and its description no longer singles out windows and wall art.

### Fixed

- Pieces could be dragged, turned, or scaled so part of them hung past a wall or into a notch in the floor.
- A back wall could paint over part of a wide piece standing flush against it.
- A see-through rug kept the whole drawing canvas as its footprint and selection outline, leaving empty space around a small drawing. Custom wall pieces now outline just the drawing too.

## [0.2.0] - 2026-12-25

### Added

- Block Builder in the Studio: furniture, lighting, and decor for the floor or a table are now built from stackable 3D blocks, with starters and four-way rotation.
- See-through rugs and wall pieces, with an optional rug background.
- A Home button beside each view's title returns to the start screen.

### Changed

- The start screen wallpaper changes when you tap the room, not on a timer.
- Walls that would hide floor behind them are cut low.
- The selected piece is outlined on the floor or wall it sits on.
- Removing a piece from a room no longer shows an Undo message.
- The Start screen menu entry is gone; use the Home button.

### Fixed

- Pieces, walls, and furniture parts overlapping in the wrong order.
- The start screen room's floor seam and corner overlap.
- A deleted creation staying on walls, floors, and in pickers.
- Tapping a wall or floor could also press a button in the sheet that opened.

## [0.1.0] - 2026-12-25

### Added

- Start screen with a floating room block over changing wallpaper, music, and sound effects.
- Room designer: four shape presets and a tile grid, wallpaper and flooring, drag to move, turn, resize, and layer pieces.
- Studio with a Pattern Editor and a Prop Editor, and a Creations library.
- Built-in wallpapers, floors, rugs, and furniture.
- Room pictures, room files that carry their custom pieces, creation files, Export and Import, hidden achievements, and offline use.
