# Jockey (developer notes)

Jockey is a pocket set of calculators and quick reference charts, served at `jockey.horsepocket.com`, built on
`@hp/shared` 0.33.3. Everything runs on the device and the app makes no network calls. User-facing help is in
[`HELP.md`](HELP.md).

```bash
npm ci && npm test && npm run lint && npm run build && npm run dev
```

## Layout

| Path | What is in it |
| --- | --- |
| `src/lib/` | Pure math and chart data, with the tests. Nothing here imports React or `@hp/shared`. |
| `src/registry/` | What the app lists: calculators, references, and the schema calculators. |
| `src/components/calculators/` | Calculators with their own screens. |
| `src/components/refs/` | Reference charts. |
| `src/components/views.ts` | Which component draws each custom calculator and each reference. |

Gold is the calculator accent and silver is the reference accent (`data-metal` in `src/styles/app.css`).
The calculator categories in the side menu are lifted above Help and About with CSS `order`, because the
shared `SideMenu` has no slot there.

## Add a calculator

Most calculators are a form and an answer. Those need no screen code:

1. Add `src/registry/schemas/<name>.ts` exporting a `CalculatorSchema`: the `fields` (type, label, units,
   default, and when each shows) and a pure `compute(values)` that returns `null` (not filled in yet), an error,
   or output cards. Use `src/registry/schemas/area.ts` as the model.
2. Add one entry to `CALCULATORS` in `src/registry/calculators.ts`: `id`, `category`, `name`, `blurb`,
   `refs` (charts linked from it), `kind: 'schema'`, and `schema`.
3. Add tests for the math in `src/lib/`.

A calculator that needs its own screen uses `kind: 'custom'` with a `view` name: add the name to the type in
`src/registry/types.ts`, write the component in `src/components/calculators/`, and map it in
`src/components/views.ts`.

## Add a reference

1. Put the values in `src/lib/` and add a test.
2. Write the chart in `src/components/refs/`.
3. Add its id to `ReferenceViewId`, one entry to `REFERENCES` in `src/registry/references.ts`, and one line in
   `src/components/views.ts`.

## Saved data

IndexedDB `jockey_data`: `fields` (last calculator, angle unit, history, form inputs), `sites`, `satellites`,
`links`, and `achievements`. Azimuth and Elevation and Link Budget share the sites and satellites. Backups are
`hp-jockey-YYYY-MM-DD.json`. A change to the saved shape needs a new `DATA_VERSION` in `src/lib/data.ts` and
the matching entry in `scripts/cloudflare/bridge.mjs`.

## Notes on the values

- Look angles use a WGS84 site and a geostationary radius. An inclined satellite is sampled over one day.
- Clear air loss is an approximate sea level zenith value (after ITU-R P.676) divided by the sine of the
  elevation, held below 5°. Weather is a fade the user picks.
- MOD/COD & Link Ratios uses ICSR = (2 / Ø) × (1 / Rc) × TDR, with bandwidth twice the symbol rate.
  The 3 dB bandwidth equals ICSR. (C+N)/N to C/N needs a reading above 0 dB.
- Base Conversion uses BigInt. Values are signed with a leading minus; the fixed-width table reads each
  8, 16, 32 and 64-bit pattern as unsigned and as signed two's complement.
- Ohm's Law & Power keeps the order values were typed in (`order`); only the last two typed count, and a
  third typed value clears the oldest. Values are converted to V, A, Ω and W before solving.
- Speed Conversion uses exact factors (1 mph = 0.44704 m/s, 1 knot = 1852 m/h) and Mach 1 = 340.29 m/s,
  the sea-level standard. Data rates use decimal prefixes for Kbps/KB and binary prefixes for KiB/MiB/GiB.
- Finance: tip is figured on the pre-tax subtotal. Pay rates use a 5-day week; biweekly is 26 pays a year, semi-monthly 24 and monthly 12, whatever weeks per year is set. Loans use monthly compounding of the APR / 12 and are paid down month by month, so extra payments shorten the term. Compound interest adds contributions at the end of each period and uses the equivalent rate per contribution period, so any compounding frequency works with monthly or yearly contributions. Total contributed includes the starting amount.
- The Brocade rollover tab lists console port signals only. No wire color order has been confirmed, so none is drawn.
