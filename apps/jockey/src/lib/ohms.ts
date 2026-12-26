/** Ohm's Law and Power: any 2 of voltage, current, resistance and power give the other two. Pure TypeScript. */
import { fmt, num } from './format.ts';

export type Quantity = 'v' | 'i' | 'r' | 'p';

export const QUANTITIES: readonly Quantity[] = ['v', 'i', 'r', 'p'];

export const QUANTITY_INFO: Record<Quantity, { name: string; symbol: string; units: readonly { value: string; label: string; factor: number }[]; base: string }> = {
  v: {
    name: 'Voltage',
    symbol: 'V',
    base: 'V',
    units: [
      { value: 'mV', label: 'mV', factor: 1e-3 },
      { value: 'V', label: 'V', factor: 1 },
      { value: 'kV', label: 'kV', factor: 1e3 },
    ],
  },
  i: {
    name: 'Current',
    symbol: 'I',
    base: 'A',
    units: [
      { value: 'uA', label: 'µA', factor: 1e-6 },
      { value: 'mA', label: 'mA', factor: 1e-3 },
      { value: 'A', label: 'A', factor: 1 },
    ],
  },
  r: {
    name: 'Resistance',
    symbol: 'R',
    base: 'Ω',
    units: [
      { value: 'ohm', label: 'Ω', factor: 1 },
      { value: 'kohm', label: 'kΩ', factor: 1e3 },
      { value: 'Mohm', label: 'MΩ', factor: 1e6 },
    ],
  },
  p: {
    name: 'Power',
    symbol: 'P',
    base: 'W',
    units: [
      { value: 'mW', label: 'mW', factor: 1e-3 },
      { value: 'W', label: 'W', factor: 1 },
      { value: 'kW', label: 'kW', factor: 1e3 },
    ],
  },
};

export const isQuantity = (s: string): s is Quantity => (QUANTITIES as readonly string[]).includes(s);

export function unitOf(q: Quantity, value: string | undefined) {
  const units = QUANTITY_INFO[q].units;
  return units.find((u) => u.value === value) ?? units.find((u) => u.factor === 1)!;
}

/** The saved inputs of the Ohm's Law calculator. */
export type OhmInputs = Record<string, string>;

/** Which quantities were typed, oldest first. Only the last two count. */
export function typedOrder(saved: OhmInputs): Quantity[] {
  const order = (saved.order ?? '').split(',').filter(isQuantity);
  const unique = order.filter((q, i) => order.indexOf(q) === i);
  return unique.filter((q) => (saved[q] ?? '').trim() !== '');
}

/** Records a typed value. A third typed quantity replaces the oldest one, so at most two are inputs. */
export function typeQuantity(saved: OhmInputs, q: Quantity, text: string): OhmInputs {
  const order = typedOrder(saved).filter((k) => k !== q);
  const next: OhmInputs = { ...saved, [q]: text };
  if (text.trim() !== '') order.push(q);
  while (order.length > 2) {
    const dropped = order.shift()!;
    next[dropped] = '';
  }
  next.order = order.join(',');
  return next;
}

export interface OhmSolved {
  q: Quantity;
  /** In the base unit (V, A, Ω, W). */
  base: number;
  formula: string;
}

export type OhmResult =
  | { status: 'empty' }
  | { status: 'waiting'; inputs: Quantity[] }
  | { status: 'error'; error: string; inputs: Quantity[] }
  | { status: 'ok'; inputs: [Quantity, Quantity]; solved: [OhmSolved, OhmSolved] };

type Pair = `${Quantity}${Quantity}`;

const SOLVERS: Record<string, (a: number, b: number) => [number, number]> = {
  vi: (v, i) => [v / i, v * i], // r, p
  vr: (v, r) => [v / r, (v * v) / r], // i, p
  vp: (v, p) => [p / v, (v * v) / p], // i, r
  ir: (i, r) => [i * r, i * i * r], // v, p
  ip: (i, p) => [p / i, p / (i * i)], // v, r
  rp: (r, p) => [Math.sqrt(p * r), Math.sqrt(p / r)], // v, i
};

const FORMULAS: Record<string, [string, string]> = {
  vi: ['R = V / I', 'P = V × I'],
  vr: ['I = V / R', 'P = V² / R'],
  vp: ['I = P / V', 'R = V² / P'],
  ir: ['V = I × R', 'P = I² × R'],
  ip: ['V = P / I', 'R = P / I²'],
  rp: ['V = √(P × R)', 'I = √(P / R)'],
};

const OTHERS: Record<string, [Quantity, Quantity]> = {
  vi: ['r', 'p'],
  vr: ['i', 'p'],
  vp: ['i', 'r'],
  ir: ['v', 'p'],
  ip: ['v', 'r'],
  rp: ['v', 'i'],
};

/** Solves from the saved inputs. Values are read in their chosen unit prefixes. */
export function solveOhms(saved: OhmInputs): OhmResult {
  const order = typedOrder(saved);
  if (order.length === 0) return { status: 'empty' };
  if (order.length === 1) return { status: 'waiting', inputs: order };
  const inputs = order.slice(-2) as [Quantity, Quantity];
  const base: number[] = [];
  for (const q of inputs) {
    const n = num(saved[q]);
    const name = QUANTITY_INFO[q].name.toLowerCase();
    if (n === null) return { status: 'error', error: `${QUANTITY_INFO[q].name} isn't a number.`, inputs };
    if (n <= 0) return { status: 'error', error: `${name[0].toUpperCase()}${name.slice(1)} must be above 0.`, inputs };
    base.push(n * unitOf(q, saved[`${q}Unit`]).factor);
  }
  const key = [...inputs].sort((a, b) => QUANTITIES.indexOf(a) - QUANTITIES.indexOf(b)).join('') as Pair;
  const [x, y] = inputs[0] === key[0] ? base : [base[1], base[0]];
  const values = SOLVERS[key](x, y);
  const [q1, q2] = OTHERS[key];
  const [f1, f2] = FORMULAS[key];
  if (!values.every((n) => Number.isFinite(n) && n > 0)) {
    return { status: 'error', error: 'Those values are too large or too small to solve.', inputs };
  }
  return {
    status: 'ok',
    inputs,
    solved: [
      { q: q1, base: values[0], formula: f1 },
      { q: q2, base: values[1], formula: f2 },
    ],
  };
}

/** A solved value shown in its chosen unit prefix, e.g. "250 mA". */
export function showQuantity(q: Quantity, base: number, unit: string | undefined): string {
  const u = unitOf(q, unit);
  return `${fmt(base / u.factor, 6)} ${u.label}`;
}

/** The 12 Ohm's Law and Power formulas, grouped by what they solve. */
export const OHM_FORMULAS: readonly { q: Quantity; formulas: readonly string[] }[] = [
  { q: 'v', formulas: ['V = I × R', 'V = P / I', 'V = √(P × R)'] },
  { q: 'i', formulas: ['I = V / R', 'I = P / V', 'I = √(P / R)'] },
  { q: 'r', formulas: ['R = V / I', 'R = V² / P', 'R = P / I²'] },
  { q: 'p', formulas: ['P = V × I', 'P = I² × R', 'P = V² / R'] },
];
