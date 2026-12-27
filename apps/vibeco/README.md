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
- Each stage's upgrades, hardware and crew skills multiply its step on that CI, so bonuses compound down the chain.
- Bots burn Tokens while they work. ENTER is free.
- The game clock rests on the title screen and while hidden; returning catches up in one go (12h, up to 24h with Studio Rep). Time already counted is never counted again if the device clock goes back.
- The save is Base64 with a checksum, in the `fields` store of `vibeco_data`. It catches damage and casual edits; it is not security. A save that fails is kept under the meta key `damaged_save`.
- Achievements use the shared engine in their own store and are not in backups.
- `src/lib/icons.ts` imports the other apps' `favicon.svg` files at build time, so no artwork is copied.
