/** Speed conversion: travel speeds and data transfer rates. Pure TypeScript. */
import { fmt, num } from './format.ts';

export type SpeedMode = 'travel' | 'data';

export interface SpeedUnit {
  value: string;
  label: string;
  name: string;
  /** Size of one unit in the base unit (m/s for travel, bits per second for data). */
  factor: number;
  group?: string;
}

/** Sea-level standard speed of sound, Mach 1. */
export const MACH_1 = 340.29;

const MPH = 0.44704;
const KNOT = 1852 / 3600;

export const TRAVEL_UNITS: readonly SpeedUnit[] = [
  { value: 'mph', label: 'mph', name: 'Miles per hour', factor: MPH },
  { value: 'kmh', label: 'km/h', name: 'Kilometres per hour', factor: 1 / 3.6 },
  { value: 'ms', label: 'm/s', name: 'Metres per second', factor: 1 },
  { value: 'fts', label: 'ft/s', name: 'Feet per second', factor: 0.3048 },
  { value: 'kn', label: 'kn', name: 'Knots', factor: KNOT },
  { value: 'mach', label: 'Mach', name: 'Mach', factor: MACH_1 },
];

export const DATA_UNITS: readonly SpeedUnit[] = [
  { value: 'bps', label: 'bps', name: 'Bits per second', factor: 1, group: 'Bits' },
  { value: 'Kbps', label: 'Kbps', name: 'Kilobits per second', factor: 1e3, group: 'Bits' },
  { value: 'Mbps', label: 'Mbps', name: 'Megabits per second', factor: 1e6, group: 'Bits' },
  { value: 'Gbps', label: 'Gbps', name: 'Gigabits per second', factor: 1e9, group: 'Bits' },
  { value: 'KBs', label: 'KB/s', name: 'Kilobytes per second', factor: 8e3, group: 'Bytes (decimal)' },
  { value: 'MBs', label: 'MB/s', name: 'Megabytes per second', factor: 8e6, group: 'Bytes (decimal)' },
  { value: 'GBs', label: 'GB/s', name: 'Gigabytes per second', factor: 8e9, group: 'Bytes (decimal)' },
  { value: 'KiBs', label: 'KiB/s', name: 'Kibibytes per second', factor: 8 * 1024, group: 'Bytes (binary)' },
  { value: 'MiBs', label: 'MiB/s', name: 'Mebibytes per second', factor: 8 * 1024 ** 2, group: 'Bytes (binary)' },
  { value: 'GiBs', label: 'GiB/s', name: 'Gibibytes per second', factor: 8 * 1024 ** 3, group: 'Bytes (binary)' },
];

export const speedUnits = (mode: SpeedMode): readonly SpeedUnit[] => (mode === 'data' ? DATA_UNITS : TRAVEL_UNITS);

export const isSpeedMode = (s: string | undefined): s is SpeedMode => s === 'travel' || s === 'data';

export const isSpeedUnit = (mode: SpeedMode, s: string | undefined): boolean => speedUnits(mode).some((u) => u.value === s);

export type SpeedResult = { ok: true; base: number } | { ok: false; error: string } | null;

/** Reads a typed speed in one unit. Null when empty. Zero is allowed; negatives are not. */
export function parseSpeed(text: string | undefined, mode: SpeedMode, unit: string): SpeedResult {
  if (!(text ?? '').trim()) return null;
  const n = num(text);
  if (n === null) return { ok: false, error: "That isn't a number." };
  if (n < 0) return { ok: false, error: 'Speed can\'t be negative.' };
  const u = speedUnits(mode).find((x) => x.value === unit) ?? speedUnits(mode)[0];
  const base = n * u.factor;
  if (!Number.isFinite(base)) return { ok: false, error: 'That speed is too large.' };
  return { ok: true, base };
}

/** A base-unit speed shown in one unit, without the unit label. */
export function speedIn(base: number, unit: SpeedUnit, sig = 6): string {
  return fmt(base / unit.factor, sig);
}

/** Travel speed benchmarks, in m/s. */
export const TRAVEL_BENCHMARKS: readonly { name: string; ms: number }[] = [
  { name: 'Walking', ms: 1.4 },
  { name: 'Running (jog)', ms: 3 },
  { name: 'Cycling', ms: 5.5 },
  { name: 'City street, 25 mph', ms: 25 * MPH },
  { name: 'Highway, 65 mph', ms: 65 * MPH },
  { name: 'High-speed rail', ms: 300 / 3.6 },
  { name: 'Airliner cruise', ms: 250 },
  { name: 'Speed of sound (Mach 1)', ms: MACH_1 },
];

/** Common link and interface rates, in bits per second (peak, before overhead). */
export const LINK_RATES: readonly { name: string; bps: number }[] = [
  { name: 'Dial-up modem', bps: 56e3 },
  { name: 'Bluetooth Classic', bps: 3e6 },
  { name: 'USB 2.0', bps: 480e6 },
  { name: 'Fast Ethernet', bps: 100e6 },
  { name: 'Gigabit Ethernet', bps: 1e9 },
  { name: 'Wi-Fi 5 (typical)', bps: 433e6 },
  { name: 'Wi-Fi 6 (typical)', bps: 1200e6 },
  { name: 'USB 3.0', bps: 5e9 },
  { name: '2.5G Ethernet', bps: 2.5e9 },
  { name: '10 Gigabit Ethernet', bps: 10e9 },
  { name: 'USB 3.2 Gen 2x2', bps: 20e9 },
  { name: 'Thunderbolt 3 / 4', bps: 40e9 },
];

/** Bits per second shown as a bit rate, e.g. "480 Mbps". */
export function bitRate(bps: number): string {
  if (bps >= 1e9) return `${fmt(bps / 1e9, 4)} Gbps`;
  if (bps >= 1e6) return `${fmt(bps / 1e6, 4)} Mbps`;
  if (bps >= 1e3) return `${fmt(bps / 1e3, 4)} Kbps`;
  return `${fmt(bps, 4)} bps`;
}

/** Bits per second shown as a decimal byte rate, e.g. "60 MB/s". */
export function byteRate(bps: number): string {
  const B = bps / 8;
  if (B >= 1e9) return `${fmt(B / 1e9, 4)} GB/s`;
  if (B >= 1e6) return `${fmt(B / 1e6, 4)} MB/s`;
  if (B >= 1e3) return `${fmt(B / 1e3, 4)} KB/s`;
  return `${fmt(B, 4)} B/s`;
}
