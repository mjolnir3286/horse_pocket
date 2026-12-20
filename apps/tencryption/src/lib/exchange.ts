/**
 * Tiny Diffie–Hellman for the key exchange file. The numbers are small on purpose so an
 * eavesdropper can try them all; real exchanges use numbers hundreds of digits long.
 */
import { digest } from './hash.ts';
import { ALPHABET } from './cipher.ts';

export const SMALL_PRIMES: readonly number[] = [23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97];

/** base^exp mod m, by repeated squaring. Fine for the small numbers here. */
export function modPow(base: number, exp: number, m: number): number {
  let result = 1 % m;
  let b = ((base % m) + m) % m;
  let e = exp;
  while (e > 0) {
    if (e & 1) result = (result * b) % m;
    b = (b * b) % m;
    e = Math.floor(e / 2);
  }
  return result;
}

/** g is a primitive root of p when its powers reach every number from 1 to p − 1. */
export function isPrimitiveRoot(g: number, p: number): boolean {
  const seen = new Set<number>();
  let v = 1;
  for (let i = 1; i < p; i++) {
    v = (v * g) % p;
    seen.add(v);
  }
  return seen.size === p - 1;
}

export function smallestPrimitiveRoot(p: number): number {
  for (let g = 2; g < p; g++) if (isPrimitiveRoot(g, p)) return g;
  return 0;
}

/** What an eavesdropper does with tiny numbers: try every exponent until g^x mod p matches. */
export function bruteForceExponent(g: number, target: number, p: number): number | null {
  let v = 1;
  for (let x = 1; x < p; x++) {
    v = (v * g) % p;
    if (v === target) return x;
  }
  return null;
}

/** A toy 2-letter fingerprint of a public number, short enough to read out loud. Real fingerprints are long hashes. */
export function fingerprint(p: number, g: number, publicKey: number): string {
  const d = digest('key:' + p + ':' + g + ':' + publicKey);
  return ALPHABET[parseInt(d.slice(0, 4), 16) % 26] + ALPHABET[parseInt(d.slice(4), 16) % 26];
}
