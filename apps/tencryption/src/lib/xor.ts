/** XOR on bytes, for the one-time pad file. Messages are plain ASCII: A–Z and spaces. */

export function toBytes(text: string): number[] {
  return [...text].map((c) => c.charCodeAt(0) & 0xff);
}

export function fromBytes(bytes: readonly number[]): string {
  return bytes.map((b) => String.fromCharCode(b)).join('');
}

/** a ⊕ b, byte by byte, as long as `a`. */
export function xorBytes(a: readonly number[], b: readonly number[]): number[] {
  return a.map((x, i) => x ^ (b[i] ?? 0));
}

export function hex(byte: number): string {
  return byte.toString(16).toUpperCase().padStart(2, '0');
}

export function bits(byte: number): string {
  return byte.toString(2).padStart(8, '0');
}

/** A byte that reads as a message character here: a capital letter or a space. */
export function isPlainByte(byte: number): boolean {
  return byte === 32 || (byte >= 65 && byte <= 90);
}

/** Shows a byte as its character if it is one, or a dot if it's junk. */
export function showByte(byte: number): string {
  return isPlainByte(byte) ? String.fromCharCode(byte) : '·';
}

/**
 * Crib dragging: `x` is C1 ⊕ C2 = P1 ⊕ P2. If message 1 has `crib` at `at`, this is what message 2
 * reads there.
 */
export function cribDrag(x: readonly number[], crib: string, at: number): number[] {
  return toBytes(crib).map((c, i) => c ^ (x[at + i] ?? 0));
}
