# VibeCo Dev

Idle studio game served at `vibeco.horsepocket.com` (#498). Built from the app template layout on `@hp/shared` 0.34.0, with its own game chrome. User docs are `HELP.md` and About (`src/config/site.ts`); this file is for developers.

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
| `src/App.tsx` | Shell: title and game screens, the game clock, saving and the three save slots, Inbox, sheets, side menu, Help, About, Achievements, backup and Reset. |
| `src/components/StartScreen.tsx` | CRT monitor title screen (CSS-only animation, still with reduced motion). |
| `src/components/` | Terminal, Store, Upgrades, Portal, AI Chat (`Chat.tsx`), Menu, Inbox, the app popup (`AppView.tsx`) and its twelve toys, and the spotlight slideshow tutorial (sample screens that don't change the player's save). |
| `src/lib/config.ts` | All 2.0 game data and tuning numbers: stages, inputs, speed costs, bots, app and edition recipes, perks. |
| `src/lib/economy.ts` | Derived timers, yields, input costs, bulk quotes, recipes, Token caps, offer value and `formatHud`. |
| `src/lib/engine.ts` | `advance`: stage cycles and pulsing, Token accumulation, offline cap, boost and Star bugs, buyout offers. |
| `src/lib/actions.ts` | What a tap or purchase does, including buyout reset and Easter egg claims. |
| `src/lib/unlocks.ts` | Shop cosmetics, their unlock conditions and prices. Each app carries a colorTheme; opening it from the Portal reveals that color. Silver and Gold are awarded by buyouts. |
| `src/lib/data.ts` | The 2.0 save blob (`VC2`) and `sanitizeState`. |

## Rules worth knowing

- Stage inputs: Code is free, Commit costs 1 LOC, Push 2 LOC + 1 Commit, Build 2 Commits + 1 Push, Debug 2 Pushes + 1 Build, Release 2 Builds + 1 Debug. Inputs are consumed when a cycle starts. Base yield is 2, doubled every 25 speed levels.
- A stage's speed upgrade costs `base × growth^level` of the previous stage's currency (Code pays LOC). Timer = base / (1.10^level × prestige speed × Byte's speed). Below 0.25 s the stage pulses and pays continuously.
- The level-up that reaches a milestone (25, 50, …) also costs Tokens: `max(1, round(stageFactor × (L / 25)^1.5))`. Multi-buys include those Tokens.
- Licensed bots auto-start their stage, including while away. Manual stages finish a running cycle while away but do not start a new one. Offline progress stops after 12 h + 3 h per Offline Cap level.
- Each deployed app earns 30 / 75 / 180 / 450 Tokens per hour by edition, capped at 24 hours' worth until collected.
- While a stage is running and the game is visible, the Terminal log adds bursts of 1–4 random coding and status lines every 1–1.5 seconds.
- A spyware-ad link can appear in that log while the Terminal is showing and a stage is running: each 60 seconds of that time has a 1 in 60 chance. After a link appears, the next cannot show for a random 1–4 hours. Tapping the link awards 1 Star and stops links for the rest of the local day. Pressing the ad's bait button unlocks the Phished! Easter egg; closing the ad does not.
- Buyout offers start at 10 deployed apps, 1–2 per day during play, one at a time, expiring after 6 hours. Accepting resets run progress and keeps Stars, perks, cosmetics, achievements, eggs and lifetime stats.
- The pixel font (Press Start 2P, SIL OFL 1.1) is bundled in `src/assets/`, so the offline CSP (`font-src 'self'`) holds.
- The save is Base64 with a checksum, in the `fields` store of `vibeco_data`. The current slot autosaves to `save`; manual saves go to `slot0`–`slot2`.
- Achievements use the shared engine in their own store and are not in backups.
- `src/lib/icons.ts` imports the other apps' `favicon.svg` files at build time, so no artwork is copied.
