/** Decimal, binary, hexadecimal and octal conversion with BigInt, so 64-bit values never lose precision. Pure TypeScript. */

export type BaseId = 'dec' | 'bin' | 'hex' | 'oct';

export interface BaseInfo {
  id: BaseId;
  /** Short name, like DEC. */
  short: string;
  name: string;
  radix: number;
  /** The usual prefix for this base, '' for decimal. */
  prefix: string;
}

export const BASES: readonly BaseInfo[] = [
  { id: 'dec', short: 'DEC', name: 'Decimal', radix: 10, prefix: '' },
  { id: 'bin', short: 'BIN', name: 'Binary', radix: 2, prefix: '0b' },
  { id: 'hex', short: 'HEX', name: 'Hexadecimal', radix: 16, prefix: '0x' },
  { id: 'oct', short: 'OCT', name: 'Octal', radix: 8, prefix: '0o' },
];

export const baseById = (id: string | undefined): BaseInfo => BASES.find((b) => b.id === id) ?? BASES[0];

export const isBaseId = (id: string | undefined): id is BaseId => BASES.some((b) => b.id === id);

/** Longest value accepted, in characters. Saved inputs keep up to 200. */
export const BASE_INPUT_MAX = 160;

export type Parsed = { ok: true; value: bigint } | { ok: false; error: string } | null;

const PREFIX_BASE: Record<string, BaseId> = { '0x': 'hex', '0b': 'bin', '0o': 'oct' };

const DIGITS: Record<BaseId, RegExp> = {
  dec: /^[0-9]+$/,
  bin: /^[01]+$/,
  hex: /^[0-9a-f]+$/,
  oct: /^[0-7]+$/,
};

const ALLOWED: Record<BaseId, string> = {
  dec: 'Decimal uses 0 to 9.',
  bin: 'Binary uses 0 and 1.',
  hex: 'Hexadecimal uses 0 to 9 and A to F.',
  oct: 'Octal uses 0 to 7.',
};

/**
 * Reads a whole number in the given base. Null when nothing is typed yet.
 * Spaces, underscores and the matching prefix (0x, 0b, 0o) are ignored, as are a leading + or −.
 * A prefix for a different base is an error, so a pasted value never gets read in the wrong base.
 */
export function parseBase(text: string, base: BaseId): Parsed {
  let s = text.replace(/[\s_]/g, '').replace(/−/g, '-').toLowerCase();
  if (!s) return null;
  if (s.length > BASE_INPUT_MAX) return { ok: false, error: 'That number is too long.' };
  let negative = false;
  if (s[0] === '-' || s[0] === '+') {
    negative = s[0] === '-';
    s = s.slice(1);
  }
  const prefix = s.slice(0, 2);
  const prefixBase = PREFIX_BASE[prefix];
  if (prefixBase) {
    if (prefixBase !== base) return { ok: false, error: `${prefix} is the ${baseById(prefixBase).name.toLowerCase()} prefix.` };
    s = s.slice(2);
  }
  if (!s) return null;
  if (!DIGITS[base].test(s)) return { ok: false, error: ALLOWED[base] };
  const value = BigInt(`${baseById(base).prefix}${s}`);
  return { ok: true, value: negative && value !== 0n ? -value : value };
}

/** Splits digits into groups of `size` from the right, joined by spaces. */
export function groupDigits(digits: string, size: number): string {
  const parts: string[] = [];
  for (let end = digits.length; end > 0; end -= size) parts.unshift(digits.slice(Math.max(0, end - size), end));
  return parts.join(' ');
}

/** Binary in 4-bit groups, padded with leading zeros to a whole nibble: 101010 -> "0010 1010". */
export function groupBinary(value: bigint): string {
  const bits = (value < 0n ? -value : value).toString(2);
  const padded = bits.padStart(Math.ceil(bits.length / 4) * 4, '0');
  return (value < 0n ? '−' : '') + groupDigits(padded, 4);
}

/** The value written in one base, without grouping. Hexadecimal uses capitals. */
export function formatBase(value: bigint, base: BaseId): string {
  const digits = (value < 0n ? -value : value).toString(baseById(base).radix).toUpperCase();
  return (value < 0n ? '-' : '') + digits;
}

/** How the value shows in a field that isn't being typed in: binary in 4-bit groups, the rest plain. */
export function displayBase(value: bigint, base: BaseId): string {
  return base === 'bin' ? groupBinary(value) : formatBase(value, base);
}

/** Bits needed to hold the value as an unsigned number. 0 takes one bit. */
export function bitLength(value: bigint): number {
  const bits = (value < 0n ? -value : value).toString(2).length;
  return bits;
}

export const WORD_SIZES = [8, 16, 32, 64] as const;

export interface WordRow {
  bits: number;
  /** The two's complement bit pattern, or null when the value doesn't fit this width. */
  pattern: string | null;
  unsigned: string | null;
  signed: string | null;
}

/**
 * The value as an 8, 16, 32 or 64-bit word. A negative value is stored as two's complement.
 * A width is null when the value is outside both its unsigned (0 to 2^n − 1) and signed (−2^(n−1) to 2^(n−1) − 1) ranges.
 */
export function wordRows(value: bigint): WordRow[] {
  return WORD_SIZES.map((bits) => {
    const size = 1n << BigInt(bits);
    const half = size >> 1n;
    if (value >= size || value < -half) return { bits, pattern: null, unsigned: null, signed: null };
    const pattern = value < 0n ? value + size : value;
    return {
      bits,
      pattern: groupDigits(pattern.toString(2).padStart(bits, '0'), 4),
      unsigned: pattern.toString(10),
      signed: (pattern >= half ? pattern - size : pattern).toString(10),
    };
  });
}

export interface LookupRow {
  dec: string;
  bin: string;
  hex: string;
  oct: string;
}

const lookupRow = (n: number): LookupRow => ({
  dec: String(n),
  bin: n.toString(2).padStart(n > 15 ? 5 : 4, '0'),
  hex: n.toString(16).toUpperCase(),
  oct: n.toString(8),
});

/** 0 to 31 in all four bases. */
export const LOOKUP_ROWS: readonly LookupRow[] = Array.from({ length: 32 }, (_, n) => lookupRow(n));

export interface PowerRow {
  power: number;
  value: string;
  hex: string;
  note: string;
}

const POWER_NOTES: Record<number, string> = {
  4: 'One hex digit',
  8: 'One byte',
  10: '1 KiB',
  16: '16-bit range',
  20: '1 MiB',
  30: '1 GiB',
  32: '32-bit range',
  40: '1 TiB',
  64: '64-bit range',
};

/** 2^0 to 2^64. */
export const POWER_ROWS: readonly PowerRow[] = Array.from({ length: 65 }, (_, p) => ({
  power: p,
  value: (1n << BigInt(p)).toString(10),
  hex: '0x' + (1n << BigInt(p)).toString(16).toUpperCase(),
  note: POWER_NOTES[p] ?? '',
}));

export interface LimitRow {
  name: string;
  dec: string;
  hex: string;
}

const limit = (name: string, v: bigint): LimitRow => ({ name, dec: v.toString(10), hex: (v < 0n ? '−0x' : '0x') + (v < 0n ? -v : v).toString(16).toUpperCase() });

/** Largest unsigned and signed values, and the most negative signed values, for common word sizes. */
export const LIMIT_ROWS: readonly LimitRow[] = [8, 16, 32, 64].flatMap((bits) => {
  const size = 1n << BigInt(bits);
  const half = size >> 1n;
  return [
    limit(`${bits}-bit unsigned max`, size - 1n),
    limit(`${bits}-bit signed max`, half - 1n),
    limit(`${bits}-bit signed min`, -half),
  ];
});
