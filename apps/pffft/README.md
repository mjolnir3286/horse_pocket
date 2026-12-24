# Pffft!

Balloon-twisting game, served at `pffft.horsepocket.com` (#337). Built from [`templates/app`](../../templates/app)
on `@hp/shared` 0.27.0. User docs are `HELP.md` and About (`src/config/site.ts`); this file is for developers.

```sh
npm ci
npm test        # src/lib/*.test.ts
npm run lint
npm run build
npm run dev     # port 4183
```

## Layout

| Path | What |
| --- | --- |
| `src/App.tsx` | Shell from the template (start screen first, header with the app icon, side menu, Help, About, legal notice, backup, Reset, achievements). One full-height play screen with no tab bar. The side menu's `extraItems` hold Achievements, the Mode switch (Creative / Challenge), Levels (Challenge), Save creation and Creations (Creative), and Start over. The air pump slides up from the bottom edge of the play area, and a Clear balloons button sits in its top right corner. |
| `src/components/StartScreen.tsx` | Title screen with Continue, Challenge, Creative, Creations and Options, and the looped canvas balloon animation behind them (still with reduced motion). |
| `src/components/OptionsSheet.tsx` | Start screen Options: Music and Sound effects switches, and Backup / Reset app data (opens the side menu). |
| `src/components/PlayArea.tsx` | The canvas: sizing at `devicePixelRatio`, the physics and drawing loop (idles once settled), and pointer handling for the pump, slicing, grabbing, joining and double-tap untwist. Mouse and touch go through the same pointer events. |
| `src/components/LevelsSheet.tsx`, `CreationsSheet.tsx`, `ResultSheet.tsx`, `PumpIcon.tsx` | Level select (locked, stars, best), saved creations (open, delete), the Check result, and the pump icon (also a Help icon). Since #404, Levels and Creations are shared `FullScreenView`s with the pinned `←` arrow; Save creation, Start over, and the result are `ModalSheet` popups with `dismissStyle="x"`. |
| `src/lib/balloon.ts` | Pure balloon model and physics (no DOM). |
| `src/lib/pump.ts` | Pump, nozzle and uninflated-balloon positions and hit areas, in world units. |
| `src/lib/levels.ts`, `src/lib/scoring.ts` | Challenge silhouettes and scoring. |
| `src/lib/render.ts` | Canvas drawing: balloons, pump, silhouettes, pop bursts. |
| `src/lib/music.ts` | Title music: a 16-bar F major chiptune loop (calliope pulse lead, oom-pah triangle bass, sparkle arpeggio, low-pass filter and limiter). Starts on the first tap, ducks during play, pauses while hidden. |
| `src/lib/sfx.ts` | Sound effects: pump puffs, squeaks, pops and a star fanfare, made with Web Audio. Follows Sound effects. |
| `src/lib/data.ts` | Saved data shape, sanitizers, level unlocks and best scores. |
| `src/lib/achievements.ts` | The achievements list. |

## Balloon model

- The world is a fixed 400 x 600 box; the canvas scales it to fit, centered, so saves and silhouettes don't depend on the screen.
- A balloon is a chain of Verlet nodes `NODE_SPACING` (8) apart, from its tied lip (node 0) to the far end, where a skinny uninflated tail is drawn. Air 1 is full (`MAX_LENGTH` 400); past 1 it bulges and wobbles, and at `POP_AIR` (1.22) it pops. While a balloon is on the nozzle, its lip and the next node stay fixed on the nozzle, pointing right, and the rest of it moves with the normal physics. Pumping adds new nodes at the far end, keeping the shape it already has. When a long balloon reaches the right wall, the wall and the bend constraints bend it, and a gentle upward lean near the right wall (`NOZZLE_LEAN`) makes it turn up along the right edge instead of buckling down. The playfield stays the fixed 400 x 600 world. Each tap or full stroke of the pump adds `TAP_AIR` / `STROKE_AIR` (0.12) air, about twice the smallest twist bubble.
- Twists are interior node indices that split the balloon into bubbles. Bubbles are kept straight by bend constraints (a short and two longer spans, scaled by inflation, so filled bubbles are firm tubes while less air stays softer); twists are hinges, and strong damping (0.86) makes posed shapes hold while keeping a little bounce. A twist pops the balloon only when the bubble being twisted is already too small to split into two bubbles of `minSegment(air)` (`MIN_SEGMENT_NODES`, or `MIN_SEGMENT_NODES_FULL` when blown all the way up); otherwise a twist near an end or another twist snaps to the nearest spot that keeps both bubbles big enough. There's no cap on the total number of twists. Twists made by joins don't bound bubbles. Dragging holds only the grabbed node, which follows the finger with some give (`GRAB_FOLLOW`), so the rest of the balloon follows with inertia.
- A join pins one node to another (another balloon, or a far part of the same one); it never pops a balloon, and dropping near an existing twist on the same balloon snaps onto that twist. A join records whether it added each twist, so untwisting the join, or popping one of its balloons, undoes only those twists. Other joins stay.
- Balloons push apart softly (spatial hash); a dragged balloon passes through others (`ghost`) so it can be dropped onto them. It's set down without a fling.
- Crowding: past `CROWD_FRACTION` of the world area (or `MAX_BALLOONS`, 48, for slow devices), each pump pops the most-inflated other balloon and pushes balloons near the nozzle away.

## Challenge scoring

The silhouette (thick strokes, `SILHOUETTE_RADIUS`) and the balloons are drawn on a 5-unit grid. The match is the Dice overlap `2|B∩S| / (|B| + |S|)`, so it needs both coverage and accuracy and covering the screen can't win. Stars at 55%, 70% and 82%. The score is `round(match × 1000)` plus a bonus of 300 at or under the level's par balloon count (150 one over, 0 two over), only with at least one star. One star opens the next level. Tests check every level fits par balloons and that a build along the strokes earns three stars.

## Data

The `pffft_data` IndexedDB database:

- `fields` (`saveFields`): `mode`, `levelId`, `progress` (best score and stars per level id), `workspace` (the Creative scene, saved 0.5 s after a change), `color`, `music` and `sound` (Music and Sound effects, both on unless turned off).
- `creations` (`saveList`): saved Creative creations (`id`, `name`, `savedAt`, `scene`), up to 100.
- `achievements` (shared engine, not backed up).

`DATA_VERSION` 1. Backups use the shared `horse-pocket-backup` format; the data section is the fields plus `creations`. `sanitizeBackup`, `sanitizeData`, `sanitizeCreations` and `sanitizeScene` rebuild everything from known fields, with caps and clamped numbers. The Challenge scene in play isn't saved. Reloads in `onChangedElsewhere` keep two tabs from saving over each other. Reset app data deletes the database and the `pffft_` keys and `pffft-` caches. No network calls; the CSP allows only `'self'`.

Bump `pffft-shell-vN` in `public/sw.js` when shipped files change. The PNG icons in `public/icons/` are rendered from `public/favicon.svg` (maskable ones on the `#e0f2fe` fill at 80%).
