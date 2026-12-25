/** Frequency spectrum bands, positions, typed input and visible color. Pure TypeScript. */
import { LIGHT_SPEED } from './link.ts';

export const F_MIN = 3;
export const F_MAX = 3e17;
export const PLANCK_EV = 4.135667696e-15;

export interface Band {
  name: string;
  /** Hz, from (inclusive) to (exclusive). */
  from: number;
  to: number;
  use?: string;
}

const G = 1e9;
const T = 1e12;
const band = (name: string, from: number, to: number, use?: string): Band => ({ name, from, to, use });
export const nmToHz = (nm: number) => LIGHT_SPEED / (nm * 1e-9);

export const ITU_BANDS: readonly Band[] = [
  band('ELF', 3, 30, 'Submarine signaling research'),
  band('SLF', 30, 300, 'Submarine communication, power mains'),
  band('ULF', 300, 3e3, 'Through-earth and mine communication'),
  band('VLF', 3e3, 30e3, 'Submarine broadcasts, navigation, time signals'),
  band('LF', 30e3, 300e3, 'Navigation beacons, time signals, longwave'),
  band('MF', 300e3, 3e6, 'AM broadcast, maritime, 160 m amateur'),
  band('HF', 3e6, 30e6, 'Shortwave, skywave long range, military and amateur, CB'),
  band('VHF', 30e6, 300e6, 'FM broadcast, air band, line-of-sight radios'),
  band('UHF', 300e6, 3 * G, 'TV, cellular, GPS, Wi-Fi 2.4 GHz, military SATCOM'),
  band('SHF', 3 * G, 30 * G, 'Satellite, radar, Wi-Fi 5/6 GHz, microwave links'),
  band('EHF', 30 * G, 300 * G, 'Protected SATCOM, 5G millimeter wave, radio astronomy'),
  band('THF', 300 * G, 3 * T, 'Terahertz imaging and research'),
];

export const IEEE_BANDS: readonly Band[] = [
  band('HF', 3e6, 30e6),
  band('VHF', 30e6, 300e6),
  band('UHF', 300e6, 1 * G),
  band('L', 1 * G, 2 * G, 'GPS, L-band satellite phones'),
  band('S', 2 * G, 4 * G, 'Weather radar, Wi-Fi, telemetry'),
  band('C', 4 * G, 8 * G, 'Satellite TV and data, rain tolerant'),
  band('X', 8 * G, 12 * G, 'Military SATCOM and radar'),
  band('Ku', 12 * G, 18 * G, 'VSAT and satellite TV (14 GHz up, 11–12 GHz down)'),
  band('K', 18 * G, 27 * G, 'Satellite downlinks, water vapor absorption'),
  band('Ka', 27 * G, 40 * G, 'High throughput satellite (30 GHz up, 20 GHz down)'),
  band('V', 40 * G, 75 * G, 'Crosslinks, 60 GHz short range'),
  band('W', 75 * G, 110 * G, 'Automotive radar, research'),
  band('mm', 110 * G, 300 * G),
];

export const NATO_BANDS: readonly Band[] = [
  band('A', 0, 250e6),
  band('B', 250e6, 500e6),
  band('C', 500e6, 1 * G),
  band('D', 1 * G, 2 * G),
  band('E', 2 * G, 3 * G),
  band('F', 3 * G, 4 * G),
  band('G', 4 * G, 6 * G),
  band('H', 6 * G, 8 * G),
  band('I', 8 * G, 10 * G),
  band('J', 10 * G, 20 * G),
  band('K', 20 * G, 40 * G),
  band('L', 40 * G, 60 * G),
  band('M', 60 * G, 100 * G),
];

export const VISIBLE_FROM = nmToHz(750);
export const VISIBLE_TO = nmToHz(380);

export const REGIONS: readonly Band[] = [
  band('Radio', 0, 300e6),
  band('Microwave', 300e6, 300 * G),
  band('Infrared', 300 * G, VISIBLE_FROM, 'Heat imaging, remote controls, fiber optics'),
  band('Visible', VISIBLE_FROM, VISIBLE_TO, 'Human vision'),
  band('Ultraviolet', VISIBLE_TO, 30e15, 'Sterilizing, curing, sunburn'),
  band('X-ray', 30e15, Infinity, 'Medical and security imaging'),
];

export const COLORS: readonly { name: string; fromNm: number; toNm: number }[] = [
  { name: 'Violet', fromNm: 380, toNm: 450 },
  { name: 'Blue', fromNm: 450, toNm: 495 },
  { name: 'Green', fromNm: 495, toNm: 570 },
  { name: 'Yellow', fromNm: 570, toNm: 590 },
  { name: 'Orange', fromNm: 590, toNm: 620 },
  { name: 'Red', fromNm: 620, toNm: 751 },
];

export const bandAt = (bands: readonly Band[], hz: number) => bands.find((b) => hz >= b.from && hz < b.to) ?? null;

export const REGION_VIEWS = [
  { id: 'full', label: 'Full', from: F_MIN, to: F_MAX },
  { id: 'radio', label: 'Radio LF–UHF', from: 30e3, to: 3 * G },
  { id: 'microwave', label: 'Microwave 1–40 GHz', from: 1 * G, to: 40 * G },
  { id: 'visible', label: 'Visible 380–750 nm', from: VISIBLE_FROM, to: VISIBLE_TO },
] as const;

/** Jump pills: where the cursor lands and what stays in view. */
export interface Jump {
  label: string;
  hz: number;
  from: number;
  to: number;
}

const jump = (label: string, b: { from: number; to: number }): Jump => {
  const center = Math.sqrt(Math.max(b.from, F_MIN) * b.to);
  const wide = Math.max(b.to / b.from, 2);
  const pad = Math.max(1.6, Math.sqrt(wide));
  return { label, hz: center, from: Math.max(F_MIN, b.from / pad), to: Math.min(F_MAX, b.to * pad) };
};
const itu = (name: string) => ITU_BANDS.find((b) => b.name === name)!;
const ieee = (name: string) => IEEE_BANDS.find((b) => b.name === name)!;

export const JUMPS: readonly Jump[] = [
  ...['ELF', 'VLF', 'LF', 'MF', 'HF', 'VHF', 'UHF'].map((n) => jump(n, itu(n))),
  ...['L', 'S', 'C', 'X', 'Ku', 'K', 'Ka', 'V', 'W'].map((n) => jump(n, ieee(n))),
  jump('Infrared', { from: 300 * G, to: VISIBLE_FROM }),
  { label: 'Visible', hz: nmToHz(550), from: VISIBLE_FROM, to: VISIBLE_TO },
  jump('UV', { from: VISIBLE_TO, to: 30e15 }),
];

const UNIT_HZ: Record<string, number> = { hz: 1, khz: 1e3, mhz: 1e6, ghz: 1e9, thz: 1e12, phz: 1e15 };
const UNIT_M: Record<string, number> = { km: 1e3, m: 1, cm: 1e-2, mm: 1e-3, um: 1e-6, 'µm': 1e-6, 'μm': 1e-6, nm: 1e-9 };

export type ParsedPosition = { ok: true; hz: number } | { ok: false; error: string };

/** "14.25 GHz" or "532 nm" → hertz. */
export function parsePosition(input: string): ParsedPosition {
  const m = /^\s*(\d+(?:\.\d*)?|\.\d+)(?:e([+-]?\d+))?\s*([a-zµμ]+)\s*$/i.exec(input.replace(/,/g, ''));
  if (!m) return { ok: false, error: 'Type a number and a unit, like 14.25 GHz or 532 nm.' };
  const n = Number(m[1] + (m[2] ? 'e' + m[2] : ''));
  const unit = m[3].toLowerCase();
  const hz = unit in UNIT_HZ ? n * UNIT_HZ[unit] : unit in UNIT_M ? LIGHT_SPEED / (n * UNIT_M[unit]) : NaN;
  if (Number.isNaN(hz)) return { ok: false, error: 'Use Hz to PHz, or nm to km.' };
  if (!(hz >= F_MIN * 0.999 && hz <= F_MAX * 1.001)) return { ok: false, error: 'That is off the chart (3 Hz to 300 PHz).' };
  return { ok: true, hz: Math.min(F_MAX, Math.max(F_MIN, hz)) };
}

/** Where a frequency sits in a view, 0 to 1, on a logarithmic scale. */
export const position = (hz: number, from: number, to: number) => Math.log(hz / from) / Math.log(to / from);
export const frequencyAt = (x: number, from: number, to: number) => from * (to / from) ** Math.min(1, Math.max(0, x));

/** An approximate screen color for a visible wavelength (after Dan Bruton's method), or null outside 380–750 nm. */
export function wavelengthColor(nm: number): string | null {
  if (nm < 379.5 || nm > 750.5) return null;
  let r = 0;
  let g = 0;
  let b = 0;
  if (nm < 440) [r, b] = [(440 - nm) / 60, 1];
  else if (nm < 490) [g, b] = [(nm - 440) / 50, 1];
  else if (nm < 510) [g, b] = [1, (510 - nm) / 20];
  else if (nm < 580) [r, g] = [(nm - 510) / 70, 1];
  else if (nm < 645) [r, g] = [1, (645 - nm) / 65];
  else r = 1;
  const dim = nm < 420 ? 0.3 + (0.7 * (nm - 380)) / 40 : nm > 700 ? 0.3 + (0.7 * (750 - nm)) / 50 : 1;
  const hex = (c: number) => Math.round(255 * Math.max(0, c * dim) ** 0.8).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}
