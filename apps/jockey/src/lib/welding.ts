/**
 * Welding Setup data and lookup, plus the four welding reference charts. Pure TypeScript.
 *
 * Every filler, polarity, gas, size and preheat value here was checked against at least two independent
 * primary sources (listed in the app README). Amperage and voltage points are a representative range
 * supported by at least two sources, chosen so the values generally rise with thickness. Between sourced
 * thicknesses the band is interpolated. Below the first sourced thickness no values are shown. Above the last
 * sourced thickness the last point's values are kept for multiple passes, unless the wire or process has a
 * published maximum thickness.
 */

export type WeldProcess = 'stick' | 'mig' | 'tig' | 'flux';
export type WeldMetal = 'mild' | 'stainless' | 'aluminum' | 'cast-iron' | 'copper' | 'magnesium';
export type ThicknessUnit = 'in' | 'mm';

export const PROCESSES: readonly { id: WeldProcess; label: string }[] = [
  { id: 'stick', label: 'Stick' },
  { id: 'mig', label: 'MIG' },
  { id: 'tig', label: 'TIG' },
  { id: 'flux', label: 'Flux-core' },
];

export const METALS: readonly { id: WeldMetal; label: string }[] = [
  { id: 'mild', label: 'Mild steel' },
  { id: 'stainless', label: 'Stainless' },
  { id: 'aluminum', label: 'Aluminum' },
  { id: 'cast-iron', label: 'Cast iron' },
  { id: 'copper', label: 'Copper' },
  { id: 'magnesium', label: 'Magnesium' },
];

export const ALUMINUM_ALLOYS: readonly { id: string; label: string }[] = [
  { id: '1100', label: '1100' },
  { id: '3003', label: '3003' },
  { id: '5052', label: '5052' },
  { id: '6061', label: '6061' },
  { id: '6063', label: '6063' },
  { id: '356', label: '356/A356' },
  { id: '319', label: '319/355' },
  { id: '5xx-cast', label: '5xx castings' },
  { id: 'unknown', label: 'Unknown' },
];

export const MAGNESIUM_FORMS: readonly { id: string; label: string }[] = [
  { id: 'wrought', label: 'Wrought' },
  { id: 'cast', label: 'Cast' },
];

export const MM_PER_IN = 25.4;

/** One sourced thickness. `size` is the rod or wire diameter in inches, when two sources agree on it. */
export interface BandPoint {
  t: number;
  lo: number;
  hi: number;
  size?: string;
}

export interface GasOption {
  id: string;
  label: string;
}

const G = {
  c25: { id: 'c25', label: '75% Ar / 25% CO2' },
  co2: { id: 'co2', label: '100% CO2' },
  ar: { id: 'ar', label: '100% argon' },
  tri: { id: 'tri', label: 'Tri-mix (He/Ar/CO2)' },
  arO2: { id: 'aro2', label: '98% Ar / 2% O2' },
  arHe: { id: 'arhe', label: 'Argon-helium' },
  self: { id: 'self', label: 'Self-shielded' },
} as const;

export interface SetupInput {
  process: string;
  metal: string;
  alloy?: string;
  mg?: string;
  thickness: string;
  unit?: string;
  gas?: string;
}

export interface SetupResult {
  /** One short line instead of results, for a combination that isn't normally used or has no sourced settings. */
  note?: string;
  filler?: string;
  alternative?: string;
  size?: string;
  polarity?: string;
  amps?: string;
  volts?: string;
  gas?: string;
  preheat?: string[];
  notes?: string[];
  outside?: boolean;
  /** Thicker than the last sourced point; the last point's settings are shown for multiple passes. */
  multiPass?: boolean;
  ampBand?: readonly BandPoint[];
  voltBand?: readonly BandPoint[];
  thicknessIn?: number;
  unit: ThicknessUnit;
}

const one = (id: string, list: readonly { id: string }[], fallback: string) => (list.some((x) => x.id === id) ? id : fallback);

export function readProcess(v: string | undefined): WeldProcess {
  return one(v ?? '', PROCESSES, 'stick') as WeldProcess;
}
export function readMetal(v: string | undefined): WeldMetal {
  return one(v ?? '', METALS, 'mild') as WeldMetal;
}

/** Parses a thickness typed in inches (decimals or simple fractions like 1/8) or mm. */
export function parseThickness(text: string, unit: ThicknessUnit): number | null | 'bad' {
  const t = text.trim();
  if (!t) return null;
  const frac = t.match(/^(\d+)\s*\/\s*(\d+)$/);
  let n: number;
  if (frac) {
    const d = Number(frac[2]);
    if (d === 0) return 'bad';
    n = Number(frac[1]) / d;
  } else if (/^\d*\.?\d+$/.test(t) || /^\d+\.$/.test(t)) {
    n = Number(t);
  } else {
    return 'bad';
  }
  if (!Number.isFinite(n) || n <= 0) return 'bad';
  return unit === 'mm' ? n / MM_PER_IN : n;
}

const fmtNum = (n: number) => String(Number(n.toFixed(n < 10 ? 2 : 1)));

function rangeText(lo: number, hi: number, unit: string): string {
  if (unit === 'A') {
    lo = Math.round(lo);
    hi = Math.round(hi);
    return lo === hi ? lo + ' ' + unit : lo + '\u2013' + hi + ' ' + unit;
  }
  return lo === hi ? fmtNum(lo) + ' ' + unit : fmtNum(lo) + '\u2013' + fmtNum(hi) + ' ' + unit;
}

/** Interpolated sourced range, or null outside the sourced span. Size comes from the nearest sourced point. */
export function pointAt(points: readonly BandPoint[], t: number): BandPoint | null {
  if (points.length === 0) return null;
  const eps = 1e-6;
  if (t < points[0].t - eps || t > points[points.length - 1].t + eps) return null;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (t >= a.t - eps && t <= b.t + eps) {
      const span = b.t - a.t;
      const f = span <= 0 ? 0 : (t - a.t) / span;
      const near = Math.abs(t - a.t) <= Math.abs(b.t - t) ? a : b;
      return { t, lo: a.lo + (b.lo - a.lo) * f, hi: a.hi + (b.hi - a.hi) * f, size: near.size };
    }
  }
  const last = points[points.length - 1];
  return { t, lo: last.lo, hi: last.hi, size: last.size };
}

/** Sloped band: straight lines between sourced points. */
export function slopeBand(points: readonly BandPoint[], edge: 'lo' | 'hi'): (x: number) => number | null {
  return (x) => {
    const p = pointAt(points, x);
    return p ? p[edge] : null;
  };
}

// ---- Amperage and voltage bands (representative ranges supported by at least two primary sources) ----

const T18G = 0.048;
const T16G = 0.06;
const T14G = 0.075;
const T12G = 0.105;
const T16 = 0.0625;
const T332 = 0.09375;
const T18 = 0.125;
const T316 = 0.1875;
const T14 = 0.25;
const T516 = 0.3125;
const T38 = 0.375;

/** Stick mild steel, E7018. Starts at 1/8 in.: 16–12 gauge door-chart amps fall below the 3/32 in. rod minimum (about 70 A), and 7018 is not normally used that thin. Rod steps up so the range stays inside that diameter. */
const STICK_MILD: readonly BandPoint[] = [
  { t: T18, lo: 70, hi: 110, size: '3/32"' },
  { t: T316, lo: 105, hi: 145, size: '1/8"' },
  { t: T14, lo: 130, hi: 170, size: '5/32"' },
  { t: T516, lo: 140, hi: 175, size: '5/32"' },
];

/** Stick stainless, E308L-16. Lincoln 215 MPi amps by thickness. Diameter steps up where those amps pass the 3/32 in. rod top (about 80–90 A): 3/32 in. to about 80 A, 1/8 in. to about 120 A, 5/32 in. to about 160 A. */
const STICK_STAINLESS: readonly BandPoint[] = [
  { t: T18G, lo: 40, hi: 60, size: '3/32"' },
  { t: T16G, lo: 45, hi: 65, size: '3/32"' },
  { t: T14G, lo: 55, hi: 75, size: '3/32"' },
  { t: T12G, lo: 75, hi: 95, size: '1/8"' },
  { t: T18, lo: 90, hi: 110, size: '1/8"' },
  { t: T316, lo: 110, hi: 130, size: '5/32"' },
  { t: T14, lo: 140, hi: 160, size: '5/32"' },
];

/** Cast iron ENiFe-CI. Amperage is the published range for the rod diameter: ESAB 3/32 in. 60–100 A, 1/8 in. 80–150 A. 3/32 in. through 1/4 in., 1/8 in. above that. */
const STICK_CAST: readonly BandPoint[] = [
  { t: T18G, lo: 60, hi: 100, size: '3/32"' },
  { t: T14, lo: 60, hi: 100, size: '3/32"' },
  { t: 0.2501, lo: 80, hi: 150, size: '1/8"' },
  { t: T38, lo: 80, hi: 150, size: '1/8"' },
];

/** MIG mild steel, short circuit. Hobart catalog by thickness, Lincoln MIG guide approximate amps. .045 in. wire from 3/16 in. */
const MIG_MILD: readonly BandPoint[] = [
  { t: T18G, lo: 70, hi: 100, size: '0.035"' },
  { t: T16, lo: 80, hi: 120, size: '0.035"' },
  { t: 0.078, lo: 100, hi: 130, size: '0.035"' },
  { t: T18, lo: 120, hi: 170, size: '0.035"' },
  { t: T316, lo: 165, hi: 205, size: '0.045"' },
  { t: T14, lo: 180, hi: 225, size: '0.045"' },
];
const MIG_MILD_V: readonly BandPoint[] = [
  { t: T18G, lo: 16, hi: 19 },
  { t: T16, lo: 17, hi: 20 },
  { t: T18, lo: 19, hi: 22 },
  { t: T316, lo: 20, hi: 24 },
  { t: T14, lo: 20, hi: 24 },
];

/** MIG stainless voltage by thickness from Lincoln and Miller door charts. Amperage by thickness is not published by two primary sources past 1/8 in. */
const MIG_STAINLESS_V: readonly BandPoint[] = [
  { t: 0.036, lo: 18, hi: 20 },
  { t: T16, lo: 19, hi: 21 },
  { t: T18, lo: 20, hi: 23 },
  { t: T316, lo: 22, hi: 24 },
  { t: T14, lo: 23, hi: 25 },
  { t: T516, lo: 24, hi: 26 },
];
const MIG_STAINLESS: readonly BandPoint[] = [
  { t: T16, lo: 80, hi: 95, size: '0.030"' },
  { t: 0.078, lo: 85, hi: 100, size: '0.030"' },
  { t: T18, lo: 115, hi: 135, size: '0.030"' },
];

/** MIG aluminum. Lincoln MIG guide and Hobart aluminum guide, groove welds. */
const MIG_ALUMINUM: readonly BandPoint[] = [
  { t: T16, lo: 70, hi: 110, size: '0.030"' },
  { t: T332, lo: 90, hi: 150, size: '0.030"' },
  { t: T18, lo: 120, hi: 150, size: '0.035"' },
  { t: T316, lo: 130, hi: 180, size: '3/64"' },
  { t: T14, lo: 175, hi: 225, size: '3/64"' },
  { t: T38, lo: 210, hi: 290, size: '1/16"' },
];
const MIG_ALUMINUM_V: readonly BandPoint[] = [
  { t: T16, lo: 15, hi: 20 },
  { t: T332, lo: 18, hi: 22 },
  { t: T18, lo: 20, hi: 24 },
  { t: T316, lo: 22, hi: 26 },
  { t: T14, lo: 24, hi: 28 },
  { t: T38, lo: 26, hi: 29 },
];

/** TIG mild steel. NAVAIR 01-1A-34 butt joints and Miller Multimatic 220 TIG chart. */
const TIG_MILD: readonly BandPoint[] = [
  { t: T16, lo: 55, hi: 70, size: '1/16"' },
  { t: T18, lo: 80, hi: 120, size: '3/32"' },
  { t: T316, lo: 115, hi: 150, size: '1/8"' },
  { t: T14, lo: 160, hi: 190, size: '5/32"' },
];

/** TIG stainless. NAVAIR 01-1A-34, AWS C5.5 as reprinted by Hobart, and Miller Multimatic 220. */
const TIG_STAINLESS: readonly BandPoint[] = [
  { t: T16, lo: 40, hi: 80, size: '1/16"' },
  { t: T332, lo: 55, hi: 110, size: '1/16"' },
  { t: T18, lo: 70, hi: 120, size: '3/32"' },
  { t: T316, lo: 100, hi: 150, size: '1/8"' },
  { t: T14, lo: 136, hi: 190, size: '5/32"' },
];

/** TIG aluminum, AC. NAVAIR 01-1A-34, Hobart aluminum guide, and Miller Multimatic 220. */
const TIG_ALUMINUM: readonly BandPoint[] = [
  { t: T16, lo: 60, hi: 100 },
  { t: T332, lo: 90, hi: 120 },
  { t: T18, lo: 125, hi: 150 },
  { t: T316, lo: 170, hi: 225 },
  { t: T14, lo: 210, hi: 280 },
];

/** TIG copper. NAVAIR 01-1A-34 deoxidized copper and TWI copper welding currents. */
const TIG_COPPER: readonly BandPoint[] = [
  { t: T16, lo: 110, hi: 160, size: '3/32"' },
  { t: T18, lo: 175, hi: 250, size: '1/8"' },
  { t: T316, lo: 250, hi: 325, size: '1/8"' },
  { t: T14, lo: 300, hi: 375, size: '5/32"' },
  { t: T38, lo: 375, hi: 450, size: '5/32"' },
];

/** Self-shielded flux-core voltage by thickness. Lincoln 215 MPi and Miller 211 door charts, .035 in. wire. */
const FLUX_SELF_V: readonly BandPoint[] = [
  { t: T18G, lo: 14, hi: 15, size: '0.035"' },
  { t: T16G, lo: 16, hi: 16.5, size: '0.035"' },
  { t: T14G, lo: 16.5, hi: 17, size: '0.035"' },
  { t: T12G, lo: 17, hi: 18, size: '0.035"' },
  { t: T18, lo: 17.5, hi: 19, size: '0.035"' },
  { t: T316, lo: 18, hi: 21, size: '0.035"' },
  { t: T14, lo: 18.5, hi: 21, size: '0.035"' },
];

/** Gas-shielded E71T-1, 0.045 in. Operating range agreed by Lincoln 71 and Washington Alloy 71T-1, checked against ESAB Dual Shield 710X. 0.035 in. is dropped: only Washington Alloy publishes that diameter. */
const FLUX_GAS: readonly BandPoint[] = [
  { t: T12G, lo: 150, hi: 285, size: '0.045"' },
  { t: 0.5, lo: 150, hi: 285, size: '0.045"' },
];
const FLUX_GAS_V: readonly BandPoint[] = [
  { t: T12G, lo: 22, hi: 33, size: '0.045"' },
  { t: 0.5, lo: 22, hi: 33, size: '0.045"' },
];

interface Filler {
  filler: string;
  alternative?: string;
  polarity: string;
}

const AL_FILLER: Record<string, { filler: string; alternative?: string }> = {
  '1100': { filler: 'ER1100', alternative: 'ER4043' },
  '3003': { filler: 'ER1100', alternative: 'ER4043' },
  '5052': { filler: 'ER5356', alternative: 'ER4043' },
  '6061': { filler: 'ER4043', alternative: 'ER5356' },
  '6063': { filler: 'ER4043', alternative: 'ER5356' },
  '356': { filler: 'ER4043', alternative: 'ER4047' },
  '319': { filler: 'ER4145', alternative: 'ER4043' },
  '5xx-cast': { filler: 'ER5356' },
  unknown: { filler: 'ER4043' },
};

function aluminumAlloy(id: string | undefined): string {
  return one(id ?? '', ALUMINUM_ALLOYS, '6061');
}

/** Gases offered for a process and metal, recommended first. Empty when the process uses no gas. */
export function gasOptions(process: WeldProcess, metal: WeldMetal, thicknessIn: number | null): GasOption[] {
  if (process === 'stick') return [];
  if (process === 'flux') return metal === 'mild' ? [G.self, G.c25] : [];
  if (process === 'mig') {
    if (metal === 'mild') return [G.c25];
    if (metal === 'stainless') return [G.tri];
    if (metal === 'aluminum') return [G.ar];
    if (metal === 'copper') {
      const thin = thicknessIn !== null && thicknessIn <= 5 / MM_PER_IN;
      return thin || thicknessIn === null ? [G.ar, G.arHe] : [G.arHe, G.ar];
    }
    return [];
  }
  // TIG
  if (metal === 'mild' || metal === 'stainless' || metal === 'aluminum' || metal === 'magnesium') return [G.ar];
  if (metal === 'copper') {
    const thin = thicknessIn !== null && thicknessIn <= 2 / MM_PER_IN;
    return thin || thicknessIn === null ? [G.ar, G.arHe] : [G.arHe, G.ar];
  }
  return [];
}

function round5(n: number): number {
  return Math.round(n / 5) * 5;
}
function cToF(c: number): number {
  return round5((c * 9) / 5 + 32);
}
function fToC(f: number): number {
  return round5(((f - 32) * 5) / 9);
}

function preheatRange(loC: number, hiC: number, about: boolean): string {
  const loF = cToF(loC);
  const hiF = cToF(hiC);
  const f = loC === hiC ? String(loF) : loF + '–' + hiF;
  const c = loC === hiC ? String(loC) : loC + '–' + hiC;
  return (about ? 'About ' : '') + f + ' °F (' + c + ' °C)';
}

/** Copper preheat from the TWI table, by process and thickness. Room-temperature rows are not shown as preheat. Gaps above the last listed TIG row, and MIG from 12.5 to 16 mm, keep the next thicker published preheat so thicker copper does not lose it. */
function copperPreheat(process: WeldProcess, tIn: number): string | null {
  const mm = tIn * MM_PER_IN;
  if (process === 'tig') {
    if (mm <= 2) return 'None';
    if (mm <= 5) return preheatRange(50, 50, true);
    if (mm <= 10) return preheatRange(100, 200, false);
    if (mm <= 12.5) return preheatRange(350, 350, true);
    return preheatRange(400, 450, false);
  }
  if (process === 'mig') {
    if (mm < 5) return 'Up to 210 °F (100 °C)';
    if (mm <= 7) return preheatRange(100, 100, true);
    if (mm <= 12.5) return preheatRange(200, 300, false);
    return preheatRange(350, 450, false);
  }
  return null;
}

/** Rod diameter limits, amps. A displayed stick range must sit inside the limits of the rod shown. */
const STICK_LIMITS: Record<string, Record<string, readonly [number, number]>> = {
  mild: { '3/32"': [70, 110], '1/8"': [90, 165], '5/32"': [125, 220] },
  stainless: { '3/32"': [40, 90], '1/8"': [70, 120], '5/32"': [100, 160] },
  'cast-iron': { '3/32"': [60, 100], '1/8"': [80, 150], '5/32"': [100, 200] },
};

const STICK_ORDER = ['3/32"', '1/8"', '5/32"'];

/** If interpolation between two rod sizes pushes the range past the smaller rod, show the larger rod. */
function stickSizeFor(metal: string, size: string | undefined, lo: number, hi: number): string | undefined {
  const limits = STICK_LIMITS[metal];
  if (!limits || !size) return size;
  const fits = (candidate: string) => {
    const lim = limits[candidate];
    return Boolean(lim && lo >= lim[0] - 0.05 && hi <= lim[1] + 0.05);
  };
  if (fits(size)) return size;
  for (const candidate of STICK_ORDER) {
    if (fits(candidate)) return candidate;
  }
  return size;
}

function fitStickRange(metal: string, size: string | undefined, lo: number, hi: number): { lo: number; hi: number; size?: string } {
  const limits = STICK_LIMITS[metal];
  const picked = stickSizeFor(metal, size, lo, hi);
  if (!limits || !picked || !limits[picked]) return { lo, hi, size: picked };
  const lim = limits[picked];
  if (lo >= lim[0] - 0.05 && hi <= lim[1] + 0.05) return { lo, hi, size: picked };
  const idx = STICK_ORDER.indexOf(picked);
  for (let i = idx; i >= 0; i--) {
    const candidate = STICK_ORDER[i];
    const c = limits[candidate];
    if (!c) continue;
    const cappedHi = Math.min(hi, c[1]);
    if (lo >= c[0] - 0.05 && cappedHi >= lo) return { lo, hi: cappedHi, size: candidate };
  }
  return { lo, hi, size: picked };
}


function fitStickBand(metal: string, points: readonly BandPoint[]): BandPoint[] {
  const out: BandPoint[] = [];
  const start = points[0].t;
  const end = points[points.length - 1].t;
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const t = start + ((end - start) * i) / steps;
    const p = pointAt(points, t);
    if (!p) continue;
    const fitted = fitStickRange(metal, p.size, p.lo, p.hi);
    out.push({ t, lo: fitted.lo, hi: fitted.hi, size: fitted.size });
  }
  return out;
}

const NO_DATA = 'No settings for this combination.';

export function weldingSetup(input: SetupInput): SetupResult | { error: string } | null {
  const process = readProcess(input.process);
  const metal = readMetal(input.metal);
  const unit: ThicknessUnit = input.unit === 'mm' ? 'mm' : 'in';
  const parsed = parseThickness(input.thickness, unit);
  if (parsed === 'bad') return { error: "Thickness isn't a number above 0." };
  const t = parsed;

  if (process === 'stick' && metal === 'magnesium') {
    return { note: NO_DATA + ' Use TIG for magnesium.', unit };
  }
  if (process === 'flux' && metal === 'aluminum') {
    return { note: NO_DATA + ' Use TIG or MIG for aluminum.', unit };
  }

  let filler: Filler | null = null;
  let ampBand: readonly BandPoint[] | undefined;
  let voltBand: readonly BandPoint[] | undefined;
  const preheat: string[] = [];
  const notes: string[] = [];

  if (metal === 'mild') {
    if (process === 'stick') {
      filler = { filler: 'E7018', alternative: 'E6013', polarity: 'DCEP or AC' };
      ampBand = STICK_MILD;
    } else if (process === 'mig') {
      filler = { filler: 'ER70S-6', alternative: 'ER70S-3', polarity: 'DCEP' };
      ampBand = MIG_MILD;
      voltBand = MIG_MILD_V;
    } else if (process === 'tig') {
      filler = { filler: 'ER70S-2', alternative: 'ER70S-6', polarity: 'DCEN' };
      ampBand = TIG_MILD;
    } else {
      const self = (input.gas ?? 'self') === 'self' || !gasOptions(process, metal, t).some((g) => g.id === input.gas);
      filler = self
        ? { filler: 'E71T-11', polarity: 'DCEN' }
        : { filler: 'E71T-1', polarity: 'DCEP' };
      if (self) {
        voltBand = FLUX_SELF_V;
      } else {
        ampBand = FLUX_GAS;
        voltBand = FLUX_GAS_V;
      }
    }
  } else if (metal === 'stainless') {
    if (process === 'stick') {
      filler = { filler: 'E308L-16', polarity: 'DCEP' };
      ampBand = STICK_STAINLESS;
    }
    else if (process === 'mig') {
      filler = { filler: 'ER308L', polarity: 'DCEP' };
      ampBand = MIG_STAINLESS;
      voltBand = MIG_STAINLESS_V;
    } else if (process === 'tig') {
      filler = { filler: 'ER308L', polarity: 'DCEN' };
      ampBand = TIG_STAINLESS;
    }
  } else if (metal === 'aluminum') {
    if (process === 'mig' || process === 'tig') {
      const a = AL_FILLER[aluminumAlloy(input.alloy)];
      filler = { filler: a.filler, alternative: a.alternative, polarity: process === 'mig' ? 'DCEP' : 'AC' };
      if (process === 'tig') ampBand = TIG_ALUMINUM;
      else {
        ampBand = MIG_ALUMINUM;
        voltBand = MIG_ALUMINUM_V;
      }
    }
  } else if (metal === 'cast-iron') {
    if (process === 'stick') {
      filler = { filler: 'ENiFe-CI', alternative: 'ENi-CI', polarity: 'AC, DCEP or DCEN' };
      ampBand = STICK_CAST;
      preheat.push('500\u20131200 \u00b0F (' + fToC(500) + '\u2013' + fToC(1200) + ' \u00b0C), never over 1400 \u00b0F (' + fToC(1400) + ' \u00b0C)');
      notes.push('Cold method: short beads, let each cool.');
    }
  } else if (metal === 'copper') {
    if (process === 'tig' || process === 'mig') {
      filler = { filler: 'ERCu', polarity: process === 'tig' ? 'DCEN' : 'DCEP' };
      if (process === 'tig') ampBand = TIG_COPPER;
      if (t !== null) {
        const p = copperPreheat(process, t);
        if (p) preheat.push(p);
      }
    }
  } else if (metal === 'magnesium') {
    if (process === 'tig') {
      const cast = input.mg === 'cast';
      filler = cast
        ? { filler: 'ER AZ92A', polarity: 'AC' }
        : { filler: 'ER AZ61A', alternative: 'ER AZ92A', polarity: 'AC' };
      if (cast) preheat.push('About 400 \u00b0F (' + fToC(400) + ' \u00b0C)');
      notes.push('Magnesium can catch fire. Keep a Class D extinguisher or dry sand nearby.');
    }
  }

  if (!filler) {
    const hint: Record<WeldMetal, string> = {
      mild: '',
      stainless: ' Use TIG for stainless.',
      aluminum: ' Use TIG or MIG for aluminum.',
      'cast-iron': ' Use stick for cast iron.',
      copper: ' Use TIG for copper.',
      magnesium: ' Use TIG for magnesium.',
    };
    return { note: NO_DATA + hint[metal], unit };
  }


  const out: SetupResult = {
    filler: filler.filler,
    alternative: filler.alternative,
    polarity: filler.polarity,
    unit,
  };

  if (t === null) {
    if (preheat.length) out.preheat = preheat;
    if (notes.length) out.notes = notes;
    return out;
  }
  out.thicknessIn = t;

  // Published thickness limits: short-circuit MIG (Lincoln MIG guide; Hobart short-circuit table is single-pass)
  // and self-shielded E71T-11 0.035 in. (Lincoln NR-211-MP, ESAB Coreshield 11).
  const limited =
    (process === 'mig' && metal === 'mild') ||
    (process === 'flux' && metal === 'mild' && filler.filler === 'E71T-11');
  const ends = [ampBand, voltBand].filter((b): b is readonly BandPoint[] => Boolean(b && b.length)).map((b) => b[b.length - 1].t);
  const lastEnd = ends.length ? Math.max(...ends) : 0;
  const multiPass = !limited && ends.length > 0 && t > lastEnd + 1e-6;
  // Above the end, keep the last settings. A band that ended earlier (stainless MIG amperage) is not carried up.
  const held = (band: readonly BandPoint[] | undefined): BandPoint | null => {
    if (!band || !band.length) return null;
    if (!multiPass) return pointAt(band, t);
    const last = band[band.length - 1];
    return last.t >= lastEnd - 1e-6 ? { t, lo: last.lo, hi: last.hi, size: last.size } : null;
  };
  const ampPoint = held(ampBand);
  const voltPoint = held(voltBand);
  if (multiPass) {
    out.multiPass = true;
    notes.unshift('Use multiple passes.');
  }
  if (ampBand && ampBand.length) {
    out.ampBand = process === 'stick' ? fitStickBand(metal, ampBand) : ampBand;
    if (ampPoint) {
      const fitted = process === 'stick' ? fitStickRange(metal, ampPoint.size, ampPoint.lo, ampPoint.hi) : ampPoint;
      out.amps = rangeText(fitted.lo, fitted.hi, 'A');
      if (fitted.size) out.size = fitted.size;
    }
  }
  const hasBand = Boolean((ampBand && ampBand.length) || (voltBand && voltBand.length));
  if (hasBand && !ampPoint && !voltPoint) out.outside = true;
  if (!out.size && voltPoint?.size) out.size = voltPoint.size;
  if (voltBand && voltBand.length) {
    const v = voltPoint;
    if (v) {
      out.voltBand = voltBand;
      out.volts = rangeText(v.lo, v.hi, 'V');
    }
  }
  if (!out.amps && !out.volts && !out.outside) {
    notes.push('No amperage data for this combination.');
  }
  if (preheat.length) out.preheat = preheat;
  if (notes.length) out.notes = notes;
  return out;
}


/** Chart links for the current Welding Setup inputs. */
export function weldingChartLinks(input: { process?: string; metal?: string }): string[] {
  const process = readProcess(input.process);
  const metal = readMetal(input.metal);
  const links = ['weld-rods'];
  if (gasOptions(process, metal, null).length > 0) links.push('weld-gases');
  if (metal === 'aluminum') links.push('weld-aluminum');
  if (process === 'tig') links.push('weld-tungsten');
  return links;
}

// ---- Reference charts ----

export interface RodRow {
  aws: string;
  use: string;
  positions: string;
  polarity: string;
}

export const RODS: readonly RodRow[] = [
  { aws: 'E6010', use: 'Mild steel, deep penetration', positions: 'All', polarity: 'DCEP' },
  { aws: 'E6011', use: 'Mild steel, AC or DC', positions: 'All', polarity: 'AC or DCEP' },
  { aws: 'E6013', use: 'Mild steel, light work', positions: 'All', polarity: 'AC, DCEN or DCEP' },
  { aws: 'E7018', use: 'Mild steel, low hydrogen', positions: 'All', polarity: 'DCEP or AC' },
  { aws: 'E7024', use: 'Mild steel, high deposition', positions: 'Flat and horizontal fillets', polarity: 'AC or DCEN' },
  { aws: 'E308L-16', use: '304 stainless', positions: 'All', polarity: 'DCEP' },
  { aws: 'ER70S-6', use: 'Mild steel MIG wire', positions: 'All', polarity: 'DCEP' },
  { aws: 'ER70S-2', use: 'Mild steel TIG rod', positions: 'All', polarity: 'DCEN' },
  { aws: 'ER308L', use: '304 stainless MIG and TIG', positions: 'All', polarity: 'MIG DCEP, TIG DCEN' },
  { aws: 'E71T-1', use: 'Mild steel, gas-shielded flux-core', positions: 'All', polarity: 'DCEP' },
  { aws: 'E71T-11', use: 'Mild steel, self-shielded flux-core', positions: 'All', polarity: 'DCEN' },
  { aws: 'ENiFe-CI', use: 'Cast iron', positions: 'All', polarity: 'AC, DCEP or DCEN' },
  { aws: 'ER4043', use: 'Aluminum', positions: 'All', polarity: 'MIG DCEP, TIG AC' },
  { aws: 'ER5356', use: 'Aluminum', positions: 'All', polarity: 'MIG DCEP, TIG AC' },
  { aws: 'ERCu', use: 'Copper', positions: 'All', polarity: 'MIG DCEP, TIG DCEN' },
];

export interface GasRow {
  metal: string;
  process: string;
  gas: string;
}

export const GASES: readonly GasRow[] = [
  { metal: 'Mild steel', process: 'MIG', gas: '75% Ar / 25% CO2, or 100% CO2' },
  { metal: 'Mild steel', process: 'TIG', gas: '100% argon' },
  { metal: 'Mild steel', process: 'Flux-core', gas: '75% Ar / 25% CO2, 100% CO2, or self-shielded' },
  { metal: 'Stainless', process: 'MIG', gas: 'Tri-mix (He/Ar/CO2), or 98% Ar / 2% O2' },
  { metal: 'Stainless', process: 'TIG', gas: '100% argon' },
  { metal: 'Aluminum', process: 'MIG', gas: '100% argon' },
  { metal: 'Aluminum', process: 'TIG', gas: '100% argon' },
  { metal: 'Copper', process: 'TIG', gas: 'Argon up to about 2 mm, then argon-helium' },
  { metal: 'Copper', process: 'MIG', gas: 'Argon up to about 5 mm, then argon-helium' },
  { metal: 'Magnesium', process: 'TIG', gas: '100% argon' },
];

export interface AlRow {
  alloy: string;
  filler: string;
  alternative: string;
}

export const ALUMINUM_PAIRINGS: readonly AlRow[] = [
  { alloy: '1100', filler: 'ER1100', alternative: 'ER4043' },
  { alloy: '3003', filler: 'ER1100', alternative: 'ER4043' },
  { alloy: '5052', filler: 'ER5356', alternative: 'ER4043' },
  { alloy: '6061', filler: 'ER4043', alternative: 'ER5356' },
  { alloy: '6063', filler: 'ER4043', alternative: 'ER5356' },
  { alloy: '356/A356', filler: 'ER4043', alternative: 'ER4047' },
  { alloy: '319/355', filler: 'ER4145', alternative: 'ER4043' },
  { alloy: '5xx castings', filler: 'ER5356', alternative: '\u2014' },
  { alloy: 'Unknown', filler: 'ER4043', alternative: '\u2014' },
];

export interface TungstenRow {
  aws: string;
  type: string;
  color: string;
  current: string;
}

export const TUNGSTENS: readonly TungstenRow[] = [
  { aws: 'EWP', type: 'Pure', color: 'Green', current: 'AC' },
  { aws: 'EWTh-2', type: '2% thoriated', color: 'Red', current: 'DC' },
  { aws: 'EWCe-2', type: '2% ceriated', color: 'Gray', current: 'AC and DC' },
  { aws: 'EWLa-1.5', type: '1.5% lanthanated', color: 'Gold', current: 'AC and DC' },
  { aws: 'EWLa-2', type: '2% lanthanated', color: 'Blue', current: 'AC and DC' },
  { aws: 'EWZr-1', type: 'Zirconiated', color: 'Brown', current: 'AC' },
];

export interface TungstenSizeRow {
  size: string;
  dcen: string;
  ac: string;
}

/** Tungsten current ranges, argon. DCEN and AC from Miller GTAW guidelines, Diamond Ground reprint of AWS, and Lincoln tungsten table. */
export const TUNGSTEN_SIZE_RANGES: readonly TungstenSizeRow[] = [
  { size: '1/16"', dcen: '50–160 A', ac: '50–150 A' },
  { size: '3/32"', dcen: '135–250 A', ac: '130–250 A' },
  { size: '1/8"', dcen: '250–400 A', ac: '225–360 A' },
];

