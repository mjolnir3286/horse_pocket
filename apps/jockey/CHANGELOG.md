# Changelog

All notable changes to this app are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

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
