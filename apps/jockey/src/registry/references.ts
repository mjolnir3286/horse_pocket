/**
 * Every reference chart, in list order. To add one, write its view in `src/components/refs/`, add its id to
 * `ReferenceViewId`, an entry here, and the view in `src/components/views.ts`. See the app README.
 */
import type { ReferenceDef, ReferenceGroupId } from './types.ts';

export const REFERENCE_GROUPS: readonly { id: ReferenceGroupId; name: string }[] = [
  { id: 'rf', name: 'RF & Spectrum' },
  { id: 'network', name: 'Networking' },
  { id: 'hardware', name: 'Cables & Hardware' },
  { id: 'electronics', name: 'Electronics & General' },
  { id: 'finance', name: 'Finance' },
  { id: 'welding', name: 'Welding' },
];

export const REFERENCES: readonly ReferenceDef[] = [
  { id: 'spectrum', name: 'EM & Frequency Spectrum', group: 'rf', blurb: 'Drag from ELF to UV', keywords: 'frequency wavelength color colour visible light radio microwave satcom band itu ieee nato hf vhf uhf ku ka' },
  { id: 'db', name: 'dB, dBm & Watts', group: 'rf', blurb: 'Power levels and ratios', keywords: 'decibel milliwatt gain loss ratio' },
  { id: 'vswr', name: 'VSWR & Return Loss', group: 'rf', blurb: 'Reflected and passed power', keywords: 'swr standing wave reflection gamma mismatch' },
  { id: 'modcod', name: 'SATCOM MOD/COD & Ratios', group: 'rf', blurb: 'Symbol rate, bandwidth, C/N, Eb/N0 and C/kT', keywords: 'modcod mod/cod bpsk qpsk oqpsk symbol rate icsr tdr bandwidth c/n eb/n0 c/kt c/n0 satcom coding rate (c+n)/n' },
  { id: 'waveguide', name: 'Waveguide & Coax', group: 'rf', blurb: 'WR sizes and cable loss', keywords: 'wr90 wr75 rg58 rg6 lmr400 heliax attenuation impedance' },
  { id: 'cidr', name: 'CIDR Subnet Chart', group: 'network', blurb: '/0 to /32 with host counts', keywords: 'mask hosts subnet prefix wildcard' },
  { id: 'ip-ports', name: 'Special IPs & Ports', group: 'network', blurb: 'Reserved ranges and well-known ports', keywords: 'rfc1918 private loopback multicast tcp udp http ssh dns ipv6' },
  { id: 'cables', name: 'Ethernet & Cable Pinouts', group: 'hardware', blurb: 'Wire colors, pin by pin', keywords: 't568a t568b crossover rollover console brocade db9 rs232 serial rj45' },
  { id: 'headers', name: 'Motherboard & PSU Headers', group: 'hardware', blurb: 'ATX, CPU, PCIe, front panel, USB, fans', keywords: 'atx eps power front panel usb fan argb rgb pinout' },
  { id: 'fractions', name: 'Fractions, Decimals & mm', group: 'hardware', blurb: '1/64" steps from 1/64" to 1"', keywords: 'fraction decimal millimetres millimeters inch inches shop drill size 1/64 1/32 1/16 1/8 conversion' },
  { id: 'drill-tap', name: 'Drill & Tap Sizes', group: 'hardware', blurb: 'UNC, UNF and metric tap and clearance drills', keywords: 'drill tap thread unc unf metric coarse clearance hole 75% screw bolt' },
  { id: 'bolt-torque', name: 'Bolt Torque', group: 'hardware', blurb: 'Typical dry torque for UNC, UNF and metric bolts', keywords: 'torque bolt grade 5 grade 8 8.8 10.9 ft-lb nm tightening fastener' },
  { id: 'ram-pcie', name: 'RAM & PCIe Generations', group: 'hardware', blurb: 'Speeds, bandwidth and keys', keywords: 'ddr3 ddr4 ddr5 pci express lanes slot' },
  { id: 'resistor', name: 'Resistor Color Codes', group: 'electronics', blurb: '4 and 5 band', keywords: 'ohms tolerance band colour' },
  { id: 'awg', name: 'AWG Wire Gauge', group: 'electronics', blurb: 'Size, resistance and ampacity', keywords: 'wire diameter amps current' },
  { id: 'electrical', name: 'Electrical Formulas & Standards', group: 'electronics', blurb: "Ohm's law, series and parallel, voltages and breakers", keywords: "ohm ohms law power voltage current resistance watts amp volts series parallel capacitor breaker wire gauge ampacity dc ac" },
  { id: 'prefixes', name: 'SI & Binary Prefixes', group: 'electronics', blurb: 'pico to tera, KiB to TiB', keywords: 'kilo mega giga nano micro milli kib mib gib' },
  { id: 'bases', name: 'Dec, Bin, Hex & Oct', group: 'electronics', blurb: 'Number bases, powers of 2 and word limits', keywords: 'base conversion decimal binary hexadecimal octal hex bin dec oct nibble byte bits powers of 2 bit weight word size twos complement signed unsigned' },
  { id: 'speed', name: 'Speed Reference', group: 'electronics', blurb: 'Travel benchmarks and link rates in bits and bytes', keywords: 'speed conversion mph km/h m/s ft/s knots mach data transfer bps kbps mbps gbps kb/s mb/s gb/s kib mib gib ethernet wifi wi-fi usb throughput bandwidth' },
  { id: 'finance', name: 'Financial Formulas & Reference', group: 'finance', blurb: 'Rule of 72, APR vs APY, markup vs margin and pay periods', keywords: 'finance financial money tip tax split discount sale markup margin loan payment amortization interest compound apr apy rule of 72 doubling salary hourly wage pay period biweekly semi-monthly' },
  { id: 'weld-rods', name: 'Rods & Wires', group: 'welding', blurb: 'AWS class, typical use, positions and polarity', keywords: 'welding rod wire electrode aws e7018 e6013 e6010 e6011 er70s-6 er308l flux core polarity position' },
  { id: 'weld-gases', name: 'Shielding Gases', group: 'welding', blurb: 'Gases by metal and process', keywords: 'welding shielding gas argon helium co2 mig tig flux core tri-mix' },
  { id: 'weld-aluminum', name: 'Aluminum Filler Pairings', group: 'welding', blurb: 'Filler by aluminum alloy', keywords: 'welding aluminum filler 4043 5356 4145 1100 6061 5052 356 casting' },
  { id: 'weld-tungsten', name: 'TIG Tungsten', group: 'welding', blurb: 'Tungsten types, colors and sizes', keywords: 'welding tig tungsten electrode lanthanated ceriated thoriated zirconiated color size' },
];
