# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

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
