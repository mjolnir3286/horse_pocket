# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.8.0] - 2026-12-30

### Added

- Welding Setup thick plate: above the thickest sourced point, the last size, amperage and voltage stay shown with "Use multiple passes.", and the graph marker sits at the end of the band. Short-circuit MIG on mild steel and self-shielded flux-core still show the out-of-range message there. Amperage is shown in whole amps.
- Welding Setup fixes: stick amperage stays inside the rod diameter shown, and E7018 starts at 1/8 in. MIG mild steel offers 75% Ar / 25% CO2 and MIG stainless offers tri-mix. Gas-shielded flux-core shows 0.045 in. E71T-1 amperage and voltage. Copper preheat no longer shows room temperature, and thick copper keeps a preheat. Inch thickness uses the text keyboard so fractions can be typed. Combinations with a filler but no amperage or voltage say so.
- Welding Setup rework: settings now come from manufacturer manuals, door charts and military manuals instead of hobby sites. Bands slope between sourced thicknesses, and amperage generally rises with thickness. Stainless stick, cast iron stick, copper TIG, TIG rod sizes, and flux-core wire size are included. The TIG Tungsten chart lists DCEN and AC amperage by tungsten size. Inputs sit in one card, with the in/mm toggle beside thickness. Chart links show only the charts that apply. Graphs label thickness, amps and volts, and the selected gas is not repeated as a result. Results say "Starting points. Adjust on scrap." Unsupported combinations say "No settings for this combination." and name the usual process when there is one.
- Welding Setup calculator in a new Welding category: pick Stick, MIG, TIG or Flux-core, the base metal (with an aluminum alloy or magnesium form), and the thickness in inches or mm. It shows a generic AWS filler and one alternative, rod or wire size, polarity, and the amperage range, plus voltage for MIG and flux-core where sourced. Shielding gas appears only for processes that use one. Cast iron, copper and magnesium show a preheat line, cast iron also shows the cold method, and magnesium has a short fire-safety note. Amperage is drawn as a shaded band against thickness, with a marker at the entered thickness; MIG and flux-core add a separate voltage graph. Combinations that aren't normally used, and thicknesses outside the sourced range, say so instead of showing invented values.
- Welding reference group: Rods & Wires, Shielding Gases, Aluminum Filler Pairings, and TIG Tungsten.

## [0.7.0] - 2026-12-30

### Added

- Unit Converter in General & Math: one category picker with Length, Area, Volume, Cooking, Weight, Temperature, Speed, Data size, Time, Pressure, Angle, Torque, Fuel economy, and Energy & Power. Type in any unit and the others update, each with a copy button. Each category keeps its own last inputs.
- Graphing calculator in General & Math: plot up to 8 functions of x, entered in a pull-up drawer under the graph and its legend. Each equation has an optional label, a color, a show/hide button and a delete button. Pan by dragging, pinch or wheel to zoom, reset the view, tap or drag on a curve to trace it, and tap a zero or intersection to drop a numbered marker. The readout inside the graph moves to another corner when held and dragged. DEG/RAD switch, which also sets the x-axis unit.
- Percent calculator in General & Math: X% of Y, percent change from A to B, and A is what percent of B.
- Date & Time calculator in General & Math: days between two dates (with weeks and days), add or subtract days from a date using a signed number and a ± button (with the weekday), and time zones: a date and time in one zone shown in Zulu (UTC), as a military date-time group, in the device's zone, and in zones added from the time zone list. A DST switch picks which occurrence is meant when a time repeats as the clocks go back.
- Voltage Drop calculator in General & Math: DC or single-phase AC, or three-phase AC, with voltage, current, one-way length in ft or m, copper or aluminum, and AWG size give the voltage drop in volts and percent, the voltage at the load, and the smallest AWG that keeps the drop at or under 3%. Linked to the AWG Wire Gauge and Electrical Formulas charts.
- Coordinate Converter in RF & Satcom: enter a position as decimal degrees, degrees-minutes-seconds, degrees-decimal-minutes or MGRS, or tap or drag the crosshair on an offline world map (Natural Earth), and see it in all four, each with a copy button. DMS and DDM boxes insert °, ' and " as digits are typed. Decimal degrees keeps the decimal point the user types.
- Fractions, Decimals & mm, Drill & Tap Sizes, and Bolt Torque (UNC, UNF and metric) reference charts in Cables & Hardware.
- Service worker shell cache `jockey-shell-v7` to `jockey-shell-v8`.

### Changed

- Graphing opens in radians unless degrees was saved. Reset form returns it to radians.
- The Speed Reference link shows only when the Unit Converter's Speed category is selected.

- Unit Converter: Reset form clears only the current category.
- Removed the disclaimer sentences from the Electrical Formulas and AWG Wire Gauge charts.
- Speed Conversion moved into the Unit Converter as its Speed category, with its Travel and Data transfer modes, all units, and its link to the Speed Reference chart. The separate Speed Conversion entry is gone. A saved last calculator of Speed Conversion opens the Unit Converter on Speed, and its saved values carry over (saved data version 2).

## [0.6.1] - 2026-12-28

### Changed

- The Portal tile opens `https://jockey.horsepocket.com/` directly. GitHub Pages no longer serves `/jockey/`.

## [0.6.0] - 2026-12-26

### Added

- Finance calculator category in the side menu, with five calculators, each with a copy button on every result and the header Reset form button:
  - Tip, Tax & Split: subtotal, tax %, tip % (with 15%, 18%, 20% and 25% presets) and split count give the tax, tip, total and each person's share. Tip is figured on the pre-tax subtotal.
  - Discount, Markup & Margin: Discount / Sale mode gives savings, sale price and final price with optional sales tax. Markup & Margin mode gives profit, gross margin and markup from cost and selling price, or the selling price from cost and a target markup or margin.
  - Hourly ↔ Salary: type any of hourly, daily, weekly, biweekly, semi-monthly, monthly or annual pay and the others update live, with adjustable hours per week (40) and weeks per year (52).
  - Loan Payment: loan amount, APR, term in years or months, and an optional extra monthly payment give the monthly payment, total interest and total paid, plus payoff time, time saved and interest saved with extra payments. Works with 0% APR.
  - Compound Interest: starting amount, monthly or yearly contribution, annual rate, compounding (daily, monthly, quarterly or annually) and years give the final balance, total contributed, interest earned and effective APY.
- Financial Formulas & Reference chart in a Finance group: Rule of 72 doubling times, APR vs effective APY by compounding, markup vs gross margin, pay periods per year, and key formulas. Linked from the Finance calculators.
- Service worker shell cache `jockey-shell-v6` to `jockey-shell-v7`.

## [0.5.0] - 2026-12-26

### Added

- Ohm's Law & Power calculator in General & Math: enter any two of voltage, current, resistance and power, each with a unit prefix (mV/V/kV, µA/mA/A, Ω/kΩ/MΩ, mW/W/kW), and the other two are solved live. Inputs and solved values are tagged, the formulas used are shown, each value has a copy button, and typing a third value replaces the oldest input. Zero, negative and invalid entries show a short error.
- Speed Conversion calculator in General & Math, with Travel (mph, km/h, m/s, ft/s, knots, Mach) and Data transfer (bps, Kbps, Mbps, Gbps, KB/s, MB/s, GB/s, KiB/s, MiB/s, GiB/s) modes. Type in any unit and the others update live, each with a copy button.
- Electrical Formulas & Standards reference chart in Electronics & General: the 12 Ohm's Law and Power formulas, series and parallel resistor and capacitor rules, common DC and AC voltages, and typical US breaker and copper wire sizes. Linked from Ohm's Law & Power.
- Speed Reference chart in Electronics & General: travel speed benchmarks and common link and interface rates in bits and bytes per second. Linked from Speed Conversion.
- Service worker shell cache `jockey-shell-v5` to `jockey-shell-v6`.

## [0.4.0] - 2026-12-25

### Added

- Base Conversion calculator in General & Math: type in Decimal, Binary, Hexadecimal or Octal and the other three update live. Uses BigInt, so 64-bit values keep every digit. Spaces, underscores and the 0b, 0x and 0o prefixes are accepted, binary shows in 4-bit groups, each base has a copy button, and a card shows the value as an 8, 16, 32 and 64-bit word with its unsigned and signed (two's complement) readings.
- Dec, Bin, Hex & Oct reference chart in Electronics & General: 0 to 31 in each base, powers of 2 and bit weights from 2^0 to 2^64, and the unsigned and signed limits for 8, 16, 32 and 64-bit words. Linked from Base Conversion.
- Service worker shell cache `jockey-shell-v4` to `jockey-shell-v5`.

## [0.3.0] - 2026-12-24

### Added

- MOD/COD & Link Ratios calculator in RF & Satcom: symbol rate and bandwidth from the data rate for BPSK and QPSK/OQPSK (uncoded, 1/2 and 3/4 rate), (C+N)/N and C/N both ways, and C/N, Eb/N0 and C/kT from whichever one is known.
- SATCOM MOD/COD & Ratios reference chart in RF & Spectrum: the data rate conversion chart, the C/N and Eb/N0 relationship, and the equations with a legend. Linked from MOD/COD & Link Ratios and Satellite Link Budget.
- Service worker shell cache `jockey-shell-v3` to `jockey-shell-v4`.

## [0.2.0] - 2026-12-24

### Changed

- The calculator category lists from the side menu keep the app header, menu button, and tabs visible (shared 0.34.0).
- Service worker shell cache `jockey-shell-v2` to `jockey-shell-v3`.

### Added
- Reset form button (a circular arrow icon) beside each calculator's name clears what was typed in that calculator. Saved sites, satellites, link setups and keypad history stay.
- Service worker shell cache jockey-shell-v1 to jockey-shell-v2.

## [0.1.0] - 2026-12-24

### Added
- Calculator tab: standard and scientific, area, volume, azimuth and elevation, satellite link budget, RF power and wavelength, and IP and subnet.
- Reference tab: spectrum, dB and dBm, VSWR, waveguide and coax, CIDR, special IPs and ports, cable and header pinouts, RAM and PCIe, resistor colors, wire gauge, and prefixes.
- Saved ground sites, satellites and link setups with short codes, Export and Import, hidden achievements, and offline use.
