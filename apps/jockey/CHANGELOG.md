# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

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
