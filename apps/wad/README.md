# Wad

A take-home budget, paycheck and savings planner, served at `wad.horsepocket.com`. Built from
[`templates/app`](../../templates/app) on `@hp/shared`. User docs are `HELP.md` and About
(`src/config/site.ts`); this file is for developers.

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
| `src/App.tsx` | Shell with the Income, Taxes, Expenses and Plan tabs, side menu, Help, About, legal notice, backup and Reset. |
| `src/components/` | The tab views and the add and import sheets. |
| `src/lib/` | Logic with tests: data model and sanitizer, money math, plan calculators (Savings goal, Compound interest, Investment return, Loan & debt payoff), AI import, store layout, achievements. |

## Data

The `wad_data` IndexedDB database holds one record per row in `income`, `taxes` and `expenses`, plus the
display period and Plan in `fields` (`src/lib/stores.ts`). Data saved by older versions is moved over once on
start. Backups use the shared `horse-pocket-backup` format. No network calls; the CSP allows only `'self'`
(and `data:` images).

Bump `wad-shell-vN` in `public/sw.js` when shipped files change.
