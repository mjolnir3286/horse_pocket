/**
 * Repeatable puzzle randomness. A run seed (or the date, for the daily) always makes the same
 * puzzles, so friends can share a run. This is for games only: it is predictable by design and
 * must never be used to make real keys.
 */

export type Rng = () => number;

/** A 32-bit hash of a string (FNV-1a, then mixed), used to turn a seed into PRNG state. */
function hash32(text: string, salt: number): number {
  let h = (2166136261 ^ salt) >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/** sfc32: a small, fast, well-mixed PRNG. Returns floats in [0, 1). Not cryptographically secure. */
export function createRng(seed: string): Rng {
  let a = hash32(seed, 1);
  let b = hash32(seed, 2);
  let c = hash32(seed, 3);
  let d = hash32(seed, 4);
  const next = () => {
    a >>>= 0;
    b >>>= 0;
    c >>>= 0;
    d >>>= 0;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    t = (t + d) | 0;
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 12; i++) next();
  return next;
}

/** A whole number in [0, n). */
export function rngInt(rng: Rng, n: number): number {
  return Math.floor(rng() * n);
}

export function rngPick<T>(rng: Rng, items: readonly T[]): T {
  return items[rngInt(rng, items.length)];
}

export function rngShuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rngInt(rng, i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Run seeds: 8 characters, shown as XXXX-XXXX, from letters and digits that are hard to mix up. */
export const SEED_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const SEED_LENGTH = 8;

/** Cleans a typed seed: uppercase, only seed characters, at most 8. Returns null if it's too short. */
export function parseSeed(input: string): string | null {
  const clean = input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .split('')
    .filter((c) => SEED_ALPHABET.includes(c))
    .join('')
    .slice(0, SEED_LENGTH);
  return clean.length === SEED_LENGTH ? clean : null;
}

export function formatSeed(seed: string): string {
  return seed.slice(0, 4) + '-' + seed.slice(4);
}

/** Makes a seed from any index source, such as a secure random index (see newSeed.ts). */
export function makeSeed(index: (n: number) => number): string {
  let out = '';
  for (let i = 0; i < SEED_LENGTH; i++) out += SEED_ALPHABET[index(SEED_ALPHABET.length)];
  return out;
}

/** The local date as YYYY-MM-DD. */
export function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + d;
}

export function isDateKey(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}
