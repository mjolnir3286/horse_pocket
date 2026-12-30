/**
 * Welding Setup data and lookup, plus the four welding reference charts. Pure TypeScript.
 *
 * Every filler, polarity, gas, size and preheat value here was checked against at least two independent
 * sources (listed in the app README). Amperage and voltage bands are the overlap of at least two sources
 * at each sourced thickness. Nothing is extrapolated past the first or last sourced thickness.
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
  return lo === hi ? fmtNum(lo) + ' ' + unit : fmtNum(lo) + '\u2013' + fmtNum(hi) + ' ' + unit;
}

/** Nearest sourced point, or null outside the sourced span. */
export function pointAt(points: readonly BandPoint[], t: number): BandPoint | null {
  if (points.length === 0) return null;
  const eps = 1e-6;
  if (t < points[0].t - eps || t > points[points.length - 1].t + eps) return null;
  let best = points[0];
  for (const p of points) if (Math.abs(p.t - t) < Math.abs(best.t - t) - eps) best = p;
  return best;
}

/** Step band: each sourced point holds until the next one. */
export function stepBand(points: readonly BandPoint[], edge: 'lo' | 'hi'): (x: number) => number | null {
  return (x) => {
    const p = pointAt(points, x);
    return p ? p[edge] : null;
  };
}

// ---- Amperage and voltage bands (overlap of at least two sources at each thickness) ----

const T16 = 0.0625;
const T18 = 0.125;
const T316 = 0.1875;
const T14 = 0.25;

/** TIG, from Bead Board and Welding Advise. */
const TIG_MILD: readonly BandPoint[] = [
  { t: T16, lo: 60, hi: 90 },
  { t: T18, lo: 90, hi: 130, size: '3/32"' },
  { t: T316, lo: 140, hi: 180 },
  { t: T14, lo: 180, hi: 200 },
];
const TIG_STAINLESS: readonly BandPoint[] = [
  { t: T16, lo: 50, hi: 75 },
  { t: T18, lo: 80, hi: 110 },
  { t: T316, lo: 130, hi: 160 },
  { t: T14, lo: 160, hi: 180 },
];
const TIG_ALUMINUM: readonly BandPoint[] = [
  { t: T16, lo: 65, hi: 90 },
  { t: T18, lo: 120, hi: 160 },
  { t: T316, lo: 170, hi: 220 },
  { t: T14, lo: 220, hi: 275 },
];

/** MIG mild steel, short circuit, from the Hobart catalog and Bead Board. */
const MIG_MILD: readonly BandPoint[] = [
  { t: T16, lo: 80, hi: 100, size: '0.035"' },
  { t: T18, lo: 135, hi: 160, size: '0.035"' },
  { t: T316, lo: 145, hi: 160, size: '0.035"' },
  { t: T14, lo: 155, hi: 160, size: '0.035"' },
];
const MIG_MILD_V: readonly BandPoint[] = [
  { t: T16, lo: 17, hi: 18 },
  { t: T18, lo: 19, hi: 21 },
  { t: T316, lo: 19, hi: 21 },
  { t: T14, lo: 19, hi: 22 },
];

/** MIG stainless, short circuit, from Bead Board and Material Welding. */
const MIG_STAINLESS: readonly BandPoint[] = [
  { t: T16, lo: 85, hi: 90 },
  { t: T18, lo: 125, hi: 130 },
];
const MIG_STAINLESS_V: readonly BandPoint[] = [
  { t: T16, lo: 19, hi: 20 },
  { t: T18, lo: 20, hi: 21 },
];

/** MIG aluminum, from Bead Board and WeldIK. Voltage only overlaps at 1/8". */
const MIG_ALUMINUM: readonly BandPoint[] = [
  { t: T16, lo: 90, hi: 100 },
  { t: T18, lo: 130, hi: 140 },
];
const MIG_ALUMINUM_V: readonly BandPoint[] = [{ t: T18, lo: 22, hi: 24 }];

/** Self-shielded flux-core, mild steel, from Welding Advise and Welding Property. */
const FLUX_MILD: readonly BandPoint[] = [
  { t: T16, lo: 70, hi: 100, size: '0.030"' },
  { t: T18, lo: 100, hi: 140 },
  { t: T316, lo: 130, hi: 170, size: '0.035"' },
  { t: T14, lo: 160, hi: 200, size: '0.035"' },
];
const FLUX_MILD_V: readonly BandPoint[] = [
  { t: T16, lo: 15, hi: 17 },
  { t: T18, lo: 17, hi: 19 },
  { t: T316, lo: 18, hi: 20 },
  { t: T14, lo: 19, hi: 21 },
];

/**
 * Stick mild steel, E7018. Rod by thickness where Welding Tribe and Garage Welding agree, amps by rod
 * where CalcTrades and Welder Facts agree.
 */
const STICK_MILD: readonly BandPoint[] = [
  { t: T18, lo: 70, hi: 110, size: '3/32"' },
  { t: T316, lo: 70, hi: 110, size: '3/32"' },
  { t: T14, lo: 90, hi: 160, size: '1/8"' },
  { t: 0.375, lo: 90, hi: 160, size: '1/8"' },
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
  if (process === 'flux') return metal === 'mild' ? [G.self, G.c25, G.co2] : [];
  if (process === 'mig') {
    if (metal === 'mild') return [G.c25, G.co2];
    if (metal === 'stainless') return [G.tri, G.arO2];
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

function cToF(c: number): number {
  return Math.round((c * 9) / 5 + 32);
}
function fToC(f: number): number {
  return Math.round(((f - 32) * 5) / 9);
}

/** Copper preheat from the TWI table, by process and thickness. */
function copperPreheat(process: WeldProcess, tIn: number): string | null {
  const mm = tIn * MM_PER_IN;
  let c: string | null = null;
  if (process === 'tig') {
    if (mm <= 2) c = 'about 10';
    else if (mm <= 5) c = 'about 50';
    else if (mm <= 10) c = '100\u2013200';
    else if (mm <= 12.5) c = 'about 350';
    else if (mm <= 15) c = '400\u2013450';
  } else if (process === 'mig') {
    if (mm < 5) c = '10\u2013100';
    else if (mm <= 7) c = 'about 100';
    else if (mm <= 12.5) c = '200\u2013300';
    else if (mm > 16) c = '350\u2013450';
  }
  if (c === null) return null;
  const nums = c.match(/\d+/g)!.map(Number);
  const f = nums.map(cToF);
  const fText = f.length === 1 ? String(f[0]) : f[0] + '\u2013' + f[1];
  return fText + ' \u00b0F (' + c + ' \u00b0C)';
}

const NOT_USED = 'Not normally used for this metal.';
const NO_DATA = 'No cross-checked settings for this combination.';

export function weldingSetup(input: SetupInput): SetupResult | { error: string } | null {
  const process = readProcess(input.process);
  const metal = readMetal(input.metal);
  const unit: ThicknessUnit = input.unit === 'mm' ? 'mm' : 'in';
  const parsed = parseThickness(input.thickness, unit);
  if (parsed === 'bad') return { error: "Thickness isn't a number above 0." };
  const t = parsed;

  if ((process === 'stick' && metal === 'magnesium') || (process === 'flux' && metal === 'aluminum')) {
    return { note: NOT_USED, unit };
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
        ampBand = FLUX_MILD;
        voltBand = FLUX_MILD_V;
      }
    }
  } else if (metal === 'stainless') {
    if (process === 'stick') filler = { filler: 'E308L-16', polarity: 'DCEP' };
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
      preheat.push('500\u20131200 \u00b0F (' + fToC(500) + '\u2013' + fToC(1200) + ' \u00b0C), never over 1400 \u00b0F (' + fToC(1400) + ' \u00b0C)');
      notes.push('Cold method: short beads, let each cool.');
    }
  } else if (metal === 'copper') {
    if (process === 'tig' || process === 'mig') {
      filler = { filler: 'ERCu', polarity: process === 'tig' ? 'DCEN' : 'DCEP' };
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

  if (!filler) return { note: NO_DATA, unit };

  const gases = gasOptions(process, metal, t);
  const gas = gases.find((g) => g.id === input.gas) ?? gases[0];

  const out: SetupResult = {
    filler: filler.filler,
    alternative: filler.alternative,
    polarity: filler.polarity,
    unit,
  };
  if (gas) out.gas = gas.label;

  if (t === null) {
    if (preheat.length) out.preheat = preheat;
    if (notes.length) out.notes = notes;
    return out;
  }
  out.thicknessIn = t;

  if (ampBand && ampBand.length) {
    out.ampBand = ampBand;
    const p = pointAt(ampBand, t);
    if (!p) out.outside = true;
    else {
      out.amps = rangeText(p.lo, p.hi, 'A');
      if (p.size) out.size = p.size;
    }
  }
  if (voltBand && voltBand.length) {
    const v = pointAt(voltBand, t);
    if (v) {
      out.voltBand = voltBand;
      out.volts = rangeText(v.lo, v.hi, 'V');
    } else if (pointAt(ampBand ?? [], t)) {
      out.volts = 'No cross-checked voltage at this thickness.';
    }
  }
  if (preheat.length) out.preheat = preheat;
  if (notes.length) out.notes = notes;
  return out;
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

export const TUNGSTEN_SIZES: readonly string[] = ['1/16"', '3/32"', '1/8"'];
