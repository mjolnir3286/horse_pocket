/** Small number formatting helpers shared by Jockey's calculators and charts. Pure TypeScript. */

/** A number with up to `sig` significant digits, trailing zeros trimmed, exponent form only when very large or small. */
export function fmt(n: number, sig = 6): string {
  if (!Number.isFinite(n)) return n > 0 ? '∞' : n < 0 ? '−∞' : '—';
  if (n === 0) return '0';
  const abs = Math.abs(n);
  if (abs >= 1e15 || abs < 1e-6) return n.toExponential(Math.max(0, sig - 1)).replace(/\.?0+e/, 'e');
  const rounded = Number(n.toPrecision(sig));
  const [whole, frac] = String(Math.abs(rounded)).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (rounded < 0 ? '-' : '') + grouped + (frac ? '.' + frac : '');
}

/** Fixed decimals, never "-0.0". */
export function fix(n: number, decimals = 2): string {
  if (!Number.isFinite(n)) return n > 0 ? '∞' : n < 0 ? '−∞' : '—';
  const s = n.toFixed(decimals);
  return /^-0(\.0+)?$/.test(s) ? s.slice(1) : s;
}

/** A typed number, or null when empty or not a number. Commas are ignored. */
export function num(text: string | undefined): number | null {
  const t = (text ?? '').replace(/,/g, '').replace(/−/g, '-').trim();
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const SI: readonly [number, string][] = [
  [1e15, 'P'],
  [1e12, 'T'],
  [1e9, 'G'],
  [1e6, 'M'],
  [1e3, 'k'],
  [1, ''],
  [1e-3, 'm'],
  [1e-6, 'µ'],
  [1e-9, 'n'],
  [1e-12, 'p'],
  [1e-15, 'f'],
  [1e-18, 'a'],
];

/** 14250000000, 'Hz' → "14.25 GHz". */
export function si(value: number, unit: string, sig = 5): string {
  if (!Number.isFinite(value)) return '—';
  if (value === 0) return `0 ${unit}`;
  const [scale, prefix] = SI.find(([s]) => Math.abs(value) >= s * 0.9999999) ?? SI[SI.length - 1];
  return `${fmt(value / scale, sig)} ${prefix}${unit}`;
}
