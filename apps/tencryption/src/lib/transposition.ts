/**
 * Columnar transposition: the letters are written in rows under a number of columns, then sent
 * column by column in a secret order. Nothing is swapped, only moved. Spaces and punctuation are
 * dropped and X fills the last row.
 */
import { lettersOnly } from './cipher.ts';

export const FILLER = 'X';

/** The message's letters, with X added so they fill every row of `cols` columns. */
export function padLetters(text: string, cols: number): string {
  const letters = lettersOnly(text);
  const rem = letters.length % cols;
  return rem ? letters + FILLER.repeat(cols - rem) : letters;
}

/** `order[j]` is the grid column sent j-th. */
export function columnarEncrypt(text: string, order: readonly number[]): string {
  const cols = order.length;
  const letters = padLetters(text, cols);
  const rows = letters.length / cols;
  let out = '';
  for (const c of order) for (let r = 0; r < rows; r++) out += letters[r * cols + c];
  return out;
}

/** The cipher cut into `cols` equal chunks, in the order they were sent. Null if they don't come out even. */
export function columnChunks(cipher: string, cols: number): string[] | null {
  if (cols < 1 || cipher.length === 0 || cipher.length % cols !== 0) return null;
  const rows = cipher.length / cols;
  return Array.from({ length: cols }, (_, i) => cipher.slice(i * rows, (i + 1) * rows));
}

/** Reads the grid row by row, with chunk `arrangement[c]` standing in column c. */
export function readGrid(chunks: readonly string[], arrangement: readonly number[]): string {
  const rows = chunks[0]?.length ?? 0;
  let out = '';
  for (let r = 0; r < rows; r++) for (const i of arrangement) out += chunks[i]?.[r] ?? '';
  return out;
}

/** The arrangement that undoes `order`: grid column c holds the chunk that was sent in place order.indexOf(c). */
export function solvingArrangement(order: readonly number[]): number[] {
  return order.map((_, c) => order.indexOf(c));
}

export function columnarDecrypt(cipher: string, order: readonly number[]): string {
  const chunks = columnChunks(cipher, order.length);
  return chunks ? readGrid(chunks, solvingArrangement(order)) : '';
}

/** Letters in groups of five, the classic way to send them. */
export function groupsOfFive(letters: string): string {
  return (letters.match(/.{1,5}/g) ?? []).join(' ');
}

export function isPermutation(order: readonly number[]): boolean {
  return order.length > 0 && [...order].sort((a, b) => a - b).every((v, i) => v === i);
}
