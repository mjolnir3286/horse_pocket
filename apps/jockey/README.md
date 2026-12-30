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
| `src/components/Plot.tsx` | Reusable function plot (curves, optional shaded bands, pan, zoom, trace, marks), with helpers in `src/lib/graph.ts`. |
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
- Speed Conversion, now the Speed category of the Unit Converter, uses exact factors (1 mph = 0.44704 m/s, 1 knot = 1852 m/h) and Mach 1 = 340.29 m/s,
  the sea-level standard. Data rates use decimal prefixes for Kbps/KB and binary prefixes for KiB/MiB/GiB.
- Finance: tip is figured on the pre-tax subtotal. Pay rates use a 5-day week; biweekly is 26 pays a year, semi-monthly 24 and monthly 12, whatever weeks per year is set. Loans use monthly compounding of the APR / 12 and are paid down month by month, so extra payments shorten the term. Compound interest adds contributions at the end of each period and uses the equivalent rate per contribution period, so any compounding frequency works with monthly or yearly contributions. Total contributed includes the starting amount.
- The Brocade rollover tab lists console port signals only. No wire color order has been confirmed, so none is drawn.
- Unit Converter (`src/lib/convert.ts`). Factors are exact where the unit is defined exactly:
  - Length: 1 in = 0.0254 m, 1 ft = 0.3048 m, 1 yd = 0.9144 m, 1 mi = 1609.344 m, 1 nautical mile = 1852 m. Area and volume use the squares and cubes of these.
  - Area: 1 acre = 43,560 ft², 1 hectare = 10,000 m².
  - Volume: 1 US gallon = 231 in³ = 3.785411784 L, 1 imperial gallon = 4.54609 L.
  - Cooking: US customary. 1 gallon = 4 quarts = 8 pints = 16 cups = 128 fl oz = 256 tbsp = 768 tsp, so 1 tsp = 4.92892159375 mL. Volume to volume only.
  - Weight: 1 lb = 0.45359237 kg, 1 oz = 1/16 lb, 1 short ton = 2000 lb, 1 metric ton = 1000 kg.
  - Temperature: °F = °C × 9/5 + 32, K = °C + 273.15. Values below absolute zero (−273.15 °C) are rejected.
  - Data size: 1 byte = 8 bits; KB, MB, GB, TB are powers of 1000; KiB, MiB, GiB, TiB are powers of 1024.
  - Time: 1 day = 86,400 s, 1 week = 7 days, 1 year = 365 days.
  - Pressure: 1 bar = 100,000 Pa, 1 atm = 101,325 Pa, 1 psi = 6,894.757293168 Pa, 1 inHg = 3,386.389 Pa, 1 mmHg = 133.322387415 Pa.
  - Angle: 1 radian = 180/π degrees, 1 gradian = 0.9°, 1 NATO mil = 360/6400°.
  - Torque: 1 ft·lb = 1.3558179483314004 N·m, 1 in·lb = 1/12 ft·lb, 1 kgf·m = 9.80665 N·m.
  - Fuel economy: 1 mpg (US) = 1.609344 km / 3.785411784 L, 1 mpg (UK) = 1.609344 km / 4.54609 L, L/100 km = 100 / (km/L). Zero is rejected.
  - Energy: 1 cal = 4.184 J (thermochemical), 1 kcal = 4184 J, 1 Wh = 3600 J, 1 BTU = 1055.05585262 J (International Table). Power: 1 hp (mechanical) = 745.69987158227022 W, 1 BTU/h = 1 BTU / 3600 s.
  - Reset form clears only the current category's inputs and stays in that category.
  - Speed keeps the Speed Conversion factors. Saved Speed Conversion inputs (`inputs.speed`) move to `inputs.converter` with `category: 'speed'`, and a saved `lastCalc` of `speed` becomes `converter` on Speed. `DATA_VERSION` is 2. Jockey launched on its own subdomain and has no entry in `scripts/cloudflare/bridge.mjs`.
- Date & Time (`src/lib/datetime.ts`) counts calendar days in UTC, so daylight saving never changes a count. Time zones use `Intl.DateTimeFormat` with the zone, which handles daylight saving. A wall time skipped by a clock change uses the time just after the jump; a repeated wall time uses the first (daylight time) occurrence, or the second when the DST switch is off. The date-time group is DDHHMMZ MON YY in UTC.
- Coordinate Converter (`src/lib/coords.ts`) uses the WGS84 ellipsoid and the standard Transverse Mercator series for UTM, with the Norway (zone 32V) and Svalbard (31X, 33X, 35X, 37X) zone exceptions. MGRS output is 10 digits (1 m); input takes 2 to 10 digits and returns the centre of the square. Outside 80°S to 84°N, MGRS is reported as not available (no UPS). Checked against GeographicLib (the Python `mgrs` package 1.7.1) and MGRS for JavaScript 2.2.0, which agreed on every test point, including Norway, Svalbard, the equator, the date line and the southern hemisphere.
- Coordinate Converter map (`src/components/WorldMap.tsx`, `src/lib/worldMapData.ts`): bundled Natural Earth 1:110m land and admin 0 boundary lines, simplified, in an equirectangular projection. Natural Earth data is public domain: https://www.naturalearthdata.com/ (GeoJSON from https://github.com/nvkelso/natural-earth-vector). Coordinate input masks and pasted positions are in `src/lib/coordInput.ts`. MGRS zone numbers are written without a leading zero.
- Voltage Drop (`src/lib/vdrop.ts`): DC or single-phase AC drop = 2 × L × I × R; three-phase AC drop = √3 × L × I × R, with L the one-way length and R the resistance per unit length of one conductor. Copper R comes from Jockey's AWG data (copper at 20 °C). Aluminum R is the copper value times 2.8264 / 1.7241, the ratio of the IEC 60228 resistivities. The suggested size is the thinnest AWG in that data (0000 to 30) whose drop is 3% or less. It does not check ampacity or code rules.
- Shop charts (`src/lib/shop.ts`): fractions are 1/64" steps with 1 in = 25.4 mm. Drill & Tap lists the usual tap drill for about 75% thread and the normal-fit clearance drill. Bolt Torque lists typical dry values (nut factor about 0.20, 75% of proof load). Values were cross-checked between:
  - Tap Drill Sizes, https://tapdrillsizes.com/ (cites NBS Handbook H28, ISO 2306, ASME B18.2.8 and ISO 273)
  - Eastwood Fasteners tap drill chart, https://emfasteners.com/tools/tap-drill-chart/
  - Ecom Fasteners bolt torque chart, https://www.ecomfasteners.com/pages/bolt-torque-chart
  - Hillco Fastener Warehouse Grade 5 & 8 torque guide, https://www.hillcofasteners.com/Home/Page/gr5-gr8-torque-guide
  - MetricFasteners.com bolt torque chart, https://metricfasteners.com/pages/bolt-torque-chart
  - Cadgate ISO 898-1 metric torque chart, https://cadgate.com/metric-bolt-torque-calculator/
  - TCB Metal Works tap drill and clearance hole chart, https://tcbmetalworks.com/tap-drill-chart/
  - True Precision Machining clearance hole chart, https://www.trueprecisionmachining.com/engineering/clearance-hole-chart/
  - Little Machine Shop tap and clearance drill sizes, https://littlemachineshop.com/pages/tap-clearance-drill-sizes
  - 9/16" clearance drill (19/32"): Albany County Fasteners clearance hole chart, https://www.albanycountyfasteners.com/media/6b/b8/g0/1764944339/clearance-hole-chart.pdf, and Builderology clearance hole chart, https://builderology.com/calculators/clearance-hole-size-calculator/
  - Fastenal Torque-Tension Reference Guide, https://www.fastenal.com/content/merch_rules/images/fcom/content-library/Torque-Tension%20Reference%20Guide.pdf
  - Nutty bolt tightening torque chart, https://www.nutty.com/content/product-pdfs/Nutty_Bolt_Tightening_Torque_Chart.pdf
  - Builderology bolt torque chart, https://builderology.com/thread-charts/bolt-torque-chart/

  Every chart value agrees between at least two independent sources (torque values in whole units); otherwise the cell shows a dash.
- Graphing (`src/lib/graph.ts`, `src/lib/graphSlots.ts`, `src/components/Plot.tsx`) uses the Standard / Scientific parser with an optional `x` value; without it, `x` is still rejected. Curves are sampled once per pixel. A step larger than twice the visible y range that leaves the view or changes sign is treated as an asymptote and breaks the line. Zeros and intersections come from sign changes between samples, refined by bisection, skipping sign changes across asymptotes.

- Welding (`src/lib/welding.ts`): Welding Setup and the Welding charts. Amperage and voltage points are a representative range supported by at least two primary sources, chosen so the values generally rise with thickness. Between sourced thicknesses the band is interpolated on a straight line. Below the first sourced thickness, no amperage or voltage is shown. Above the last sourced thickness, the last point's size, amperage and voltage are kept, without increasing them, and the result says "Use multiple passes."; the graph marker stays at the end of the band. This does not apply to short-circuit MIG on mild steel (Lincoln's MIG guide says short-circuiting transfer is generally limited to thinner metal; Hobart's short-circuit table is for single-pass welds) or to self-shielded E71T-11 0.035 in. (Lincoln limits NR-211-MP 0.035 in. to 5/16 in.; ESAB Coreshield 11 says multipass welding beyond 1/2 in. may reduce properties). Those keep the out-of-range message above 1/4 in. Stainless MIG amperage ends at 1/8 in. and is not carried to thicker metal; above 5/16 in. only the 5/16 in. voltage is kept, because no wire size is sourced there. Displayed amperage is rounded to whole amps. Preheat still follows the entered thickness. Stick amperage stays inside the published range for the rod diameter shown. Stainless stick steps from 3/32 in. to 1/8 in. and 5/32 in. as amperage rises past about 80–90 A on 3/32 in. Mild steel E7018 starts at 1/8 in.; 16–12 gauge rows are omitted because those door-chart amps sit below the 3/32 in. E7018 minimum of about 70 A. Cast iron ENiFe-CI uses 60–100 A on 3/32 in. and 80–150 A on 1/8 in. MIG mild steel settings are for 75% Ar / 25% CO2, and MIG stainless settings are for tri-mix, so those are the only gases offered there. Gas-shielded flux-core offers self-shielded and 75% Ar / 25% CO2. The Shielding Gases chart still lists 100% CO2 and 98% Ar / 2% O2. Gas-shielded E71T-1 uses 0.045 in. wire, 150–285 A and 22–33 V, from Lincoln and Washington Alloy, checked against ESAB. Self-shielded amperage is omitted because Lincoln, ESAB and Washington Alloy publish different ranges for 0.035 in. Copper preheat from TWI does not show room temperature: TIG up to 2 mm is None, and MIG under 5 mm is Up to 210 °F (100 °C). MIG from 12.5 mm and TIG above 15 mm keep the thicker published preheat. Preheat conversions are rounded to the nearest 5 degrees. ER1100 and ER4145 are sold as MIG wire (Lincoln 1100 MIG spool; Hobart lists 4145 for MIG and TIG), so MIG keeps those fillers. Inches use the text keyboard so fractions can be typed. A combination with a filler but no amperage or voltage says "No amperage data for this combination." A missing voltage row is hidden. Cast iron preheat is 500–1200 °F and not over 1400 °F, with the cold method. Cast aluminum: 356/A356 ER4043, 319/355 ER4145, 5xx castings ER5356, unknown ER4043. Copper uses ERCu; preheat and gas follow thickness. Magnesium is AC TIG with argon: ER AZ61A for wrought and ER AZ92A for cast, with about 400 °F preheat for castings. NAVAIR 01-1A-34 prefers AZ92A for AZ31B, but a second primary source that prefers AZ92A over AZ61A for AZ31B was not found, so wrought stays ER AZ61A. Sources:
  - Hobart aluminum filler chart, https://www.hobartbrothers.com/downloads/Aluminum_Filler_Recommendation.pdf
  - Hobart filler metals catalog, https://www.hobartbrothers.com/wp-content/uploads/2026/01/24-07559_-_ITW101_-_Hobart_Filler_Metals_Catalog_2025_-_FINAL_Web_Use_2.pdf
  - Hobart aluminum welding guide, typical MIG and TIG parameters, https://www.hobartbrothers.com/downloads/Aluminum_Welding_Guide.pdf
  - Hobart stainless steel technical guide, TIG parameters and AWS C5.5 procedure, https://www.hobartbrothers.com/wp-content/uploads/2021/06/Stainless_Steel_Technical_Guide.pdf
  - Lincoln cast iron guidelines, https://www.lincolnelectric.com/en/welding-and-cutting-resource-center/welding-how-tos/guidelines-for-welding-cast-iron
  - Lincoln Power MIG 215 MPi operator manual, recommended weld settings door chart
  - Lincoln Power MIG 216 operator manual, application chart
  - Lincoln MIG/MAG welding guide, short-circuit and aluminum procedure tables and short-circuit transfer limits
  - Lincoln tungsten electrode current ranges
  - Lincoln Electric 71 (E71T-1) typical operating procedures
  - Miller Multimatic 220 owner's manual, welding parameter chart
  - Miller Millermatic 211 owner's manual, welding parameter chart
  - Miller Guidelines for Gas Tungsten Arc Welding, tungsten amperage ranges
  - Miller Syncrowave owner's manual, electrode and amperage selection chart
  - ESAB filler metal databook, electrode and flux-core current ranges by diameter
  - Washington Alloy 71T-1 and 71T-11 datasheets and magnesium filler catalog pages
  - Lincoln Innershield NR-211-MP typical operating procedures
  - Lincoln Electric filler metal selection guide, NR-211-MP maximum plate thickness
  - ESAB Coreshield 11 and Dual Shield 710X deposition data
  - Diamond Ground tungsten guidebook, AWS tungsten current ranges
  - NAVAIR 01-1A-34, GTAW variables for mild steel, stainless, aluminum and copper, and magnesium filler tables
  - TM 9-237 Welding Theory and Application, magnesium weld data
  - TWI copper welding, https://www.twi-global.com/technical-knowledge/job-knowledge/welding-of-copper-and-its-alloys-part-1-111.aspx
  - Crown Alloys AZ92A, https://crownalloys.com/wp-content/uploads/2021/12/MAGNES4.pdf
  - Stoody copper shielding and preheat
