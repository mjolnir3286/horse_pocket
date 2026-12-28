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
| `src/App.tsx` | Shell: title and game screens, the game clock, saving, sheets, side menu, Help, About, Achievements, backup and Reset. |
| `src/components/StartScreen.tsx` | CRT monitor title screen (CSS-only animation, still with reduced motion). |
| `src/components/` | Terminal, Upgrades, Portal, AI Chat (`Bots.tsx`), Menu, the beta-test popup and its twelve toys, and the spotlight tutorial. |
| `src/lib/config.ts` | All game data and tuning numbers. Start here to rebalance. |
| `src/lib/cascade.ts` | Parallel stage build math: feeding all 8 bars together, completion, fill rates. |
| `src/lib/dev.ts` | The `?dev=1` playtest shortcuts. They change the real save, so export first to keep it. |
| `src/lib/engine.ts` | `tick`, `advance`, offline `catchUp`, check-in, market and bot chatter. |
| `src/lib/actions.ts`, `economy.ts` | What a tap does, and derived rates, caps and prices. |
| `src/lib/data.ts` | The save blob and `sanitizeState`. |

## Rules worth knowing

- A CI's progress lives in eight bars (a bucket) on the app being updated (or the next new app), never on the CI, so retargeting loses nothing and several CIs fill one bucket.
- All 8 stages run 0–100 in parallel and repeat for `N` cycles (`NEW_APP_CYCLES` for new apps, `EDITION_CYCLES` for `'98 / '12 / '26`), carrying overflow into the next cycle. Starting stage weights are `1.0 / 0.7 / 0.9 / 0.6 / 0.9 / 0.45 / 0.35 / 0.55`; stage upgrades add `+0.0025/lv` up to `1.00`. Finished stages dim while unfinished bottlenecks stay lit, and the CRT bottom bar tracks overall deploy progress.
- Single work unit pacing: an ENTER tap (or held-ENTER repeat at 4/s) starts at 1 unit; bot tiers scale tick size (1 / 1.8 / 3 / 4.8). Bots work in bursts with a cooldown pause between them (tier cooldown share 0.30 / 0.22 / 0.14 / 0.08 of each 1 s cycle; each VRAM level cuts 2% of it, so max VRAM halves it). Burst speed is 1 / (1 - tier cooldown) times the steady rate, so with no VRAM a bot's average including cooldowns equals its steady rate (Free: 4 units/s, the same as held ENTER). Stage upgrade levels raise each stage's weight (`+0.0025/lv`, capped at `1.00`). Per-stage-pair CPU hardware (`+0.1%/lv`), Dev Tools (`+0.12%/lv`), and Agent Skills (`+1.5%/lv`, boosted by TOPS at `+2%` of the skill bonus per level) add together as that stage's multiplier (`stageMultiplier`), and `stageGains = stageWeight * stageMultiplier`. Bot-wide bonuses are additive on input work (`botBonus`: NPU, stacking/AGENTS.md), and Prestige multiplies the input (+5%/level). Later upgrade tiers unlock by total levels purchased within their own category (CI Pipeline: Dev Tools 320; Hardware: NPU/VRAM 150, Node Links #2 200, Node Links #3 & TOPS 280; AI Bots: Pro 6, Super 15, Cluster & AGENTS.md 26); Node Links #1 is ungated so horizontal order goes Node Link → Parallel CI → Bot License (licenses require a free CI slot). Each bot pays its next work chunk's Tokens up front when the chunk starts (a whole cycle's burn, so the average burn is unchanged) and waits, still assigned, if the bank can't cover it. AI Chat shows "Thinking…" beside a working bot while it is in its cooldown or waiting for Tokens. The Daily Usage Reset fills the bank to exactly its max; Billing Cycle instead boosts the daily check-in grant by 3%/lv.
- Bots burn Tokens while they work (bobbing while working, still while thinking or idle). ENTER is free and awards +1 Click per tap plus +1 Share after a random 4–20 taps.
- Shipped apps keep their 3 launch bugs (first free boost), spawn random crawling Share bugs (~1 per 2.4h, up to 10 waiting per app, paying 35 / 150 / 400 / 1000 Shares by edition), and spawn a rare shadowy boost bug (~2×/day, granting 1 saved free boost capped at 1 per shipped app).
- The game clock rests on the title screen and while hidden; returning catches up in one go (12h, up to 24h with Studio Rep). Time already counted is never counted again if the device clock goes back.
- The save is Base64 with a checksum, in the `fields` store of `vibeco_data`. It catches damage and casual edits; it is not security. A save that fails is kept under the meta key `damaged_save`.
- Achievements use the shared engine in their own store and are not in backups.
- `src/lib/icons.ts` imports the other apps' `favicon.svg` files at build time, so no artwork is copied.
- Player-facing text calls the Token store a "bank" (never "tank"). Upgrade row details name the mechanic and its per-level bonus.
- Hardware Ratings slows hype fade (−2.5%/lv) and Embeds lengthens boosts (+2.5%/lv). A save from before the split copies its Ratings level onto Embeds.
- When bots stop for lack of Tokens, AI Chat shows "Usage paused". The away summary says "The bots hit usage limits." AI Chat warns "Approaching usage limit!" when the bank is low.
