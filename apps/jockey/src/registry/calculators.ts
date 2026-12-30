/**
 * Every calculator, in menu order. To add one, write its module (a schema in `schemas/`, or a custom view in
 * `src/components/calculators/`), add an entry here, and add tests. See the app README.
 */
import { percentSchema } from './schemas/percent.ts';
import { voltageDropSchema } from './schemas/voltageDrop.ts';
import { areaSchema } from './schemas/area.ts';
import { modCodSchema } from './schemas/modcod.ts';
import { rfPowerSchema } from './schemas/rfPower.ts';
import { subnetSchema } from './schemas/subnet.ts';
import { volumeSchema } from './schemas/volume.ts';
import type { CalculatorDef, CategoryId } from './types.ts';

export const CATEGORIES: readonly { id: CategoryId; name: string }[] = [
  { id: 'general', name: 'General & Math' },
  { id: 'finance', name: 'Finance' },
  { id: 'rf', name: 'RF & Satcom' },
  { id: 'network', name: 'Networking' },
  { id: 'welding', name: 'Welding' },
];

export const DEFAULT_CALCULATOR = 'standard';

export const CALCULATORS: readonly CalculatorDef[] = [
  { id: 'standard', name: 'Standard / Scientific', category: 'general', blurb: 'Keypad with trig, logs and history', refs: [], kind: 'custom', view: 'standard' },
  { id: 'bases', name: 'Base Conversion', category: 'general', blurb: 'Decimal, binary, hexadecimal and octal', refs: ['bases'], kind: 'custom', view: 'bases' },
  { id: 'ohms', name: "Ohm's Law & Power", category: 'general', blurb: 'Voltage, current, resistance and power from any two', refs: ['electrical'], kind: 'custom', view: 'ohms' },
  { id: 'converter', name: 'Unit Converter', category: 'general', blurb: 'Length, area, volume, weight, temperature, speed and more', refs: ['speed'], kind: 'custom', view: 'converter' },
  { id: 'graph', name: 'Graphing', category: 'general', blurb: 'Plot functions of x, trace, zeros and intersections', refs: [], kind: 'custom', view: 'graph' },
  { id: 'percent', name: 'Percent', category: 'general', blurb: 'Percent of a number, percent change, and what percent', refs: [], kind: 'schema', schema: percentSchema },
  { id: 'area', name: 'Area', category: 'general', blurb: 'Flat shapes in any unit', refs: [], kind: 'schema', schema: areaSchema },
  { id: 'volume', name: 'Volume', category: 'general', blurb: 'Solids in any unit', refs: [], kind: 'schema', schema: volumeSchema },
  { id: 'datetime', name: 'Date & Time', category: 'general', blurb: 'Days between dates, add or subtract days, and time zones', refs: [], kind: 'custom', view: 'datetime' },
  { id: 'vdrop', name: 'Voltage Drop', category: 'general', blurb: 'Voltage drop and wire size for a run of wire', refs: ['awg', 'electrical'], kind: 'schema', schema: voltageDropSchema },
  { id: 'tip', name: 'Tip, Tax & Split', category: 'finance', blurb: 'Tax, tip and each person\'s share', refs: ['finance'], kind: 'custom', view: 'tip' },
  { id: 'discount', name: 'Discount, Markup & Margin', category: 'finance', blurb: 'Sale prices, profit, markup and margin', refs: ['finance'], kind: 'custom', view: 'discount' },
  { id: 'pay', name: 'Hourly ↔ Salary', category: 'finance', blurb: 'Hourly, weekly, biweekly, monthly and yearly pay', refs: ['finance'], kind: 'custom', view: 'pay' },
  { id: 'loan', name: 'Loan Payment', category: 'finance', blurb: 'Monthly payment, interest and early payoff', refs: ['finance'], kind: 'custom', view: 'loan' },
  { id: 'compound', name: 'Compound Interest', category: 'finance', blurb: 'Growth with contributions and compounding', refs: ['finance'], kind: 'custom', view: 'compound' },
  { id: 'azel', name: 'Azimuth & Elevation', category: 'rf', blurb: 'Look angles to a GEO satellite', refs: ['spectrum'], kind: 'custom', view: 'azel' },
  { id: 'coords', name: 'Coordinate Converter', category: 'rf', blurb: 'Decimal degrees, DMS, DDM and MGRS, with a map', refs: [], kind: 'custom', view: 'coords' },
  { id: 'link', name: 'Satellite Link Budget', category: 'rf', blurb: 'Losses, C/N0 and margin', refs: ['spectrum', 'db', 'modcod'], kind: 'custom', view: 'link' },
  { id: 'modcod', name: 'MOD/COD & Link Ratios', category: 'rf', blurb: 'Symbol rate, bandwidth, C/N, Eb/N0 and C/kT', refs: ['modcod', 'db'], kind: 'schema', schema: modCodSchema },
  { id: 'rf-power', name: 'RF Power & Wavelength', category: 'rf', blurb: 'dBm, watts, dB and wavelength', refs: ['db', 'vswr'], kind: 'schema', schema: rfPowerSchema },
  { id: 'subnet', name: 'IP & Subnet', category: 'network', blurb: 'IPv4 and IPv6 CIDR', refs: ['cidr', 'ip-ports'], kind: 'schema', schema: subnetSchema },
  { id: 'welding', name: 'Welding Setup', category: 'welding', blurb: 'Filler, size, polarity and amperage by process and metal', refs: ['weld-rods', 'weld-gases', 'weld-aluminum', 'weld-tungsten'], kind: 'custom', view: 'welding' },
];

export const calculatorById = (id: string): CalculatorDef => CALCULATORS.find((c) => c.id === id) ?? CALCULATORS[0];
