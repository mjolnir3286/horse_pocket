/**
 * Hashes for the hashing file and the envelope seals. These are toys: short and fast, fine for a
 * game, and nothing like a real hash such as SHA-256. A hash is not encryption: it has no key and
 * nothing to decrypt.
 */
import { ALPHABET, keyShift } from './cipher.ts';

/** FNV-1a over the text as 8 hex digits: a stand-in digest (a real SHA-256 digest is 64). */
export function digest(text: string): string {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(16).toUpperCase().padStart(8, '0');
}

/** A 2-letter seal from the digest. Anyone can recompute it, so it shows tampering, not who sent it. */
export function seal(text: string): string {
  const d = digest(text);
  return ALPHABET[parseInt(d.slice(0, 4), 16) % 26] + ALPHABET[parseInt(d.slice(4), 16) % 26];
}

/**
 * A deliberately weak toy hash for a 4-letter word: the first letter adds letters 1 and 3, the
 * second adds letters 2 and 4 (A = 0). Only 676 outputs, so collisions are easy to find.
 */
export function toyHash(word: string): string {
  const v = [...word].map(keyShift);
  return ALPHABET[((v[0] ?? 0) + (v[2] ?? 0)) % 26] + ALPHABET[((v[1] ?? 0) + (v[3] ?? 0)) % 26];
}
