# Turn

A dice roller and wheel spinner at `turn.horsepocket.com` (#158). Built from [`templates/app`](../../templates/app) on
`@hp/shared` 0.18.0. User docs are `HELP.md` and About (`src/config/site.ts`); this file is for developers.

```sh
npm ci
npm test        # src/lib/*.test.ts
npm run lint
npm run build
npm run dev
```

## Layout

| Path | What |
| --- | --- |
| `src/App.tsx` | Shell from the template: header with Install, tabs, side menu, Help, About, legal notice, backup and Reset. Holds the dice group, last results and the roll card (memory only). |
| `src/components/TabletopView.tsx` | Die cards with + and −, the count badge, the summary bar, and the Shake to roll switch. |
| `src/components/RollCard.tsx`, `RolledDie.tsx`, `DieShape.tsx` | The roll card (shared `FullScreenView` with the pinned `←` arrow), the tumble, and the flat SVG dice. |
| `src/components/SpinnerView.tsx`, `Wheel.tsx`, `EditListSheet.tsx` | The wheel, Spin with the pencil Edit button beside it, and the Edit the wheel full-screen view (shared `FullScreenView`). |
| `src/hooks/useShake.ts` | `devicemotion` listener for Shake to roll. |
| `src/components/SlotMachine.tsx` | The d100 Slot machine: 3 reels, marquee lights and the pull lever. |
| `src/lib/` | Pure rules with tests: `dice.ts`, `stats.ts`, `slot.ts`, `spinner.ts`, `shake.ts`, `animation.ts`, `colors.ts`, `data.ts`. |

## Fairness

Every result comes from `randomIndex` in `@hp/shared` (`crypto.getRandomValues` with rejection sampling), never
`Math.random`. The `src/lib` functions take the random source as an argument, so the app passes `randomIndex`
and tests pass scripted draws or the pinned snapshot's `randomIndex` (`src/lib/testRandom.ts`).

- **Dice:** the result is picked before the tumble starts; the flickering numbers are only for show. A d100 is two
  d10s, tens (`00` to `90`) and ones (`0` to `9`); `00` + `0` reads 100, so 1 to 100 are equally likely.
- **Spinner:** `pickSpin` picks the winning entry first (each equally likely), then one of its slices, then a spot
  from 15% to 85% across that slice. `spinRotation` turns the wheel 5 full turns plus whatever lands the pointer on
  that spot. Repeated slices never change the odds.

## Rules from #158

- **Dice:** d2, d4, d6, d8, d10, d12, d20, d100. A d20 shows a gold "Critical success" on 20 and a red "Critical
  failure" on 1, with one CSS shine sweep, alone or in a group.
- **Animation:** about 1.5 s (`ROLL_MS` and `--turn-roll-ms`): two bounces with a shadow, numbers flickering faster
  then slower (`flickerTimes`), the result showing from 1.22 s while the die rocks, then a small pop on landing.
  Group dice tumble together, alternating direction.
- **Groups:** + and − on each card, up to `MAX_GROUP_DICE` (10). The summary bar shows `formatGroup` ("2d6 + 1d8"),
  the last group total, Clear and Roll. Changing the group clears its last total. No bonus adder yet.
- **d2 Heads/Tails (#338):** the single d2 roll card has a **Heads/Tails** switch beside **Stats**. Off each time the card opens and not saved, like Stats. When on, the coin shows the Horse Pocket horse head for Heads (1) and a horse tail for Tails (2) during the flicker and on landing, inside the coin's inner ring, the d2 stats line reads `Heads`/`Tails` instead of `1s`/`2s`, and the screen-reader result says `Rolled Heads` or `Rolled Tails`. The d2 rolls with a vertical end-over-end coin flip (`turn-coin-flip`) instead of the tumble. Only labels change; the roll is still picked by `randomIndex` first. Group rolls and the Tabletop cards stay numeric (`d2FaceLabel` and `d2StatsLabels` in `stats.ts`).
- **d100 Slot:** the single d100 roll card has a **Slot** switch in its pinned header. Off each time the card opens and not saved, like Yacht. When on, the card shows a cabinet with three reels (hundreds, tens, ones) and a pull lever on the right. The result is a normal d100 roll from `rollDie` (`rollSlot` in `slot.ts`), shown as three digits, 001 to 100. The lever can be dragged down (past `LEVER_THRESHOLD` of its travel), tapped, clicked or pressed with Space or Enter; a tap plays a quick pull and spring back. Pulls while a spin is running are ignored. The reels spin and stop right to left (`slotStopTimes`): ones, tens, then hundreds, each settling in `SLOT_SETTLE_MS`. When ones and tens both land on 0 (only 100), the hundreds reel waits `SLOT_JACKPOT_BEAT_MS` longer. A normal roll takes about 1.7 s, a 100 about 2.05 s. Tapping the cabinet during a spin settles every reel at once. The result shows below the cabinet, and a 100 adds "Jackpot!" and a chasing light animation on the marquee bulbs (a steady glow with reduced motion). Reduced motion shows the result at once. Vibration, when on, gives light ticks while the reels spin, a tick as each reel stops, and a longer pulse on 100. **Pulls** and **Jackpots** are shown under the machine, saved in `slotStats`, and included in backups. A Slot roll counts as a d100 roll for Last and achievements, with shake counted as a shake.
- **Last results:** each die card shows its last single roll and the bar its last group total. Memory only.
- **Shake to roll:** shown on touch devices with `DeviceMotionEvent`. Off on every open, and turned off when the
  page is hidden. A jolt is 15 m/s² without gravity (24 m/s² with it), with a 1.2 s cooldown. A shake rolls the
  open card, else the group (opening its card), else nothing (`shakeTarget`). Ignored on the Spinner tab and while
  a menu or sheet is open.
- **Spinner:** 2 to `MAX_ENTRIES` (12) entries, trimmed, at most 40 characters, repeats dropped (ignoring case).
  2 to 5 entries repeat round-robin to at least 6 slices; each entry keeps one color (`colors.ts`). The spin takes
  4.2 s and eases out. A changed list resets the wheel. A swipe across the wheel (at least 24 px, `swipeSpinDirection`) spins it in the swipe's direction; `touch-action: none` on the wheel keeps the swipe from scrolling the page. The disc sits in `.wheel-clip`, which clips the rotated square SVG so it can't widen the page and push the phone tab bar off screen.
- **Starter lists (#246):** when nothing is saved yet (first visit or after Reset), `starterData()` in `data.ts` supplies the wheel and lists: **Foods** (Pizza, Burgers, Pasta, Wings, Tacos, Sushi) on the wheel, and **Foods** and **Odds/Evens** (Odd, Even) in Saved lists. They are ordinary saved lists. Saved data is never replaced by them.
- **Edit the wheel (#404):** a shared `FullScreenView` with the pinned `←` arrow. A single-line **Saved lists** dropdown fills the list name and entries when a list is picked, followed by the list name field and entry fields with up to 5 suggestions from recent entries and saved lists. The pinned bottom bar has icon buttons for **Save list** (a matching name replaces that list; up to 50 lists; saving a picked list under a changed name renames it), **Delete** (the picked saved list, one tap like other Horse Pocket deletes; off until a saved list is picked), and **Clear entries**, plus the text **Done** button. **Done** is disabled until the wheel has at least 2 entries; the `←` arrow still closes the view.
- **Roll card (#404):** the shared `FullScreenView`; the `←` arrow is disabled mid-roll, and Back or Escape closes the card.
- **Reduced motion:** no tumble, shine, or wheel transition; results show at once. No sound. A 25 ms vibration on
  landing where `navigator.vibrate` exists, only when the menu setting **Vibrate when a roll or
  spin lands** is on (`buzz(enabled)` in `buzz.ts`). The setting is in the side menu (`extraItems`), on by default, and the choice is saved.

## Data

The `turn_data` IndexedDB database (version 3, #266) holds the saved lists one record each in `lists` (each record
holds its place, `saveList`) and the separate values in `fields` (`wheel`, `recent`, `settings`, `d20Crits`, `slotStats`, one
record each, `saveFields`). `src/lib/stores.ts` splits and joins them. The app data, and the backup (`DATA_VERSION` 1), keep this shape:

```ts
{ wheel: string[]; lists: { id, name, entries }[]; recent: string[]; settings: { vibrate: boolean }; d20Crits: { successes, failures }; slotStats: { pulls, jackpots } }
```

Turn 0.4 saved it all as one document in the `data` store. The first start moves it once with `splitDocStore`
(`@hp/shared` 0.19.0), which deletes the old document only after the new records load back the same. Saves write
only what changed, and another tab's save reloads the data (`onChangedElsewhere`), so two tabs don't overwrite
each other (#152). `sanitizeData` rebuilds the data from known fields for storage and imports. Backups use the shared
`horse-pocket-backup` format; Reset app data deletes the database and the `turn_` keys and `turn-` caches.
`settings.vibrate` is on by default and `false` only when stored or imported as a real `false`. The d20 critical counters (#250) and the d100 Slot stats are the only saved results; they count single d20 rolls of 20 and 1,
and data saved before #250 reads them as 0. Nothing else is stored: no other results, no d2 stats,
no Shake setting, no d2 Heads/Tails choice. No network calls; the CSP allows only `'self'`.

Bump `turn-shell-vN` in `public/sw.js` when shipped files change. The PNG icons in `public/icons/` are rendered
from `public/favicon.svg`.
