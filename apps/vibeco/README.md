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
| `src/lib/cascade.ts` | The odometer math: feeding bars, overflow carry, fill rates. |
| `src/lib/dev.ts` | The `?dev=1` playtest shortcuts. They change the real save, so export first to keep it. |
| `src/lib/engine.ts` | `tick`, `advance`, offline `catchUp`, check-in, market and bot chatter. |
| `src/lib/actions.ts`, `economy.ts` | What a tap does, and derived rates, caps and prices. |
| `src/lib/data.ts` | The save blob and `sanitizeState`. |

## Rules worth knowing

- A CI's progress lives in eight bars (a bucket) on the app being updated (or the next new app), never on the CI, so retargeting loses nothing and several CIs fill one bucket.
- Work goes into Write Code only. A full bar wraps, keeps the overflow and steps the next one. Caps grow with the build's scale by each stage's `weight`, so Write Code stays short.
- Single work unit pacing: an ENTER tap (or held-ENTER repeat at 4/s) starts at 1 unit; bot tiers scale tick size (1 / 1.8 / 3 / 4.8). Bots work in bursts with a cooldown pause between them (tier cooldown share 0.30 / 0.22 / 0.14 / 0.08 of each 1 s cycle; each VRAM level cuts 2% of it, so max VRAM halves it). Burst speed is 1 / (1 - tier cooldown) times the steady rate, so with no VRAM a bot's average including cooldowns equals its steady rate (Free: 4 units/s, the same as held ENTER). Stage upgrade levels (+0.2%/lv), CPU hardware (+0.3%/lv, each mapped to two stages), Dev Tools (+0.5%/lv, each on two stages) and Agent Skills (+15%/lv, each on two stages, boosted by TOPS at +2% of the skill bonus per level) add together per stage as that stage's step multiplier (`stageGains`), for the CI's crew and taps. Bot-wide bonuses are additive on input work (`botBonus`: NPU, stacking/AGENTS.md), and Prestige multiplies the input (+5%/level). Later upgrade tiers unlock by lowest stage level (40 / 80 / 100 / 130); Node Links #1 is ungated so horizontal order goes Node Link → Parallel CI → Bot License (licenses require a free CI slot). Each bot pays its next work chunk's Tokens up front when the chunk starts (a whole cycle's burn, so the average burn is unchanged) and waits, still assigned, if the tank can't cover it. AI Chat shows "Thinking…" beside a working bot while it is in its cooldown or waiting for Tokens. The Daily Usage Reset fills the tank to exactly its max; Billing Cycle instead boosts the daily check-in grant by 3%/lv.
- Bots burn Tokens while they work. ENTER is free.
- The game clock rests on the title screen and while hidden; returning catches up in one go (12h, up to 24h with Studio Rep). Time already counted is never counted again if the device clock goes back.
- The save is Base64 with a checksum, in the `fields` store of `vibeco_data`. It catches damage and casual edits; it is not security. A save that fails is kept under the meta key `damaged_save`.
- Achievements use the shared engine in their own store and are not in backups.
- `src/lib/icons.ts` imports the other apps' `favicon.svg` files at build time, so no artwork is copied.
