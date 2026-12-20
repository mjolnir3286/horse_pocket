/** Classic ciphers for the puzzles. Uppercase A–Z only; anything else passes through unchanged. */

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

const CODE_A = 65;

export function isLetter(ch: string): boolean {
  return ch.length === 1 && ch >= 'A' && ch <= 'Z';
}

/** Uppercases and keeps letters, spaces and simple punctuation. */
export function normalize(text: string): string {
  return text
    .toUpperCase()
    .replace(/[^A-Z .,'?!-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function lettersOnly(text: string): string {
  return text.replace(/[^A-Z]/g, '');
}

const mod26 = (n: number) => ((n % 26) + 26) % 26;

export function shiftLetter(ch: string, shift: number): string {
  if (!isLetter(ch)) return ch;
  return String.fromCharCode(CODE_A + mod26(ch.charCodeAt(0) - CODE_A + shift));
}

/** Caesar: every letter moves forward by the same shift. */
export function caesarEncrypt(text: string, shift: number): string {
  return [...text].map((ch) => shiftLetter(ch, shift)).join('');
}

export function caesarDecrypt(text: string, shift: number): string {
  return caesarEncrypt(text, -shift);
}

/** The shift a key letter stands for: A = 0, B = 1, … Z = 25. */
export function keyShift(letter: string): number {
  return letter.charCodeAt(0) - CODE_A;
}

/**
 * Vigenère: the key repeats over the letters (spaces and punctuation don't use up a key letter),
 * and each key letter is the Caesar shift for that position.
 */
export function vigenereEncrypt(text: string, key: string, direction: 1 | -1 = 1): string {
  const shifts = [...key].map(keyShift);
  if (shifts.length === 0) return text;
  let i = 0;
  return [...text]
    .map((ch) => {
      if (!isLetter(ch)) return ch;
      const out = shiftLetter(ch, direction * shifts[i % shifts.length]);
      i += 1;
      return out;
    })
    .join('');
}

export function vigenereDecrypt(text: string, key: string): string {
  return vigenereEncrypt(text, key, -1);
}

/** The intro's machine: HORSE POCKET through this key comes out as TENCRYPTION. The key is never shown. */
export const INTRO_INPUT = 'HORSE POCKET';
export const INTRO_KEY = 'MQWKNJBRYKU';
export const INTRO_OUTPUT = 'TENCRYPTION';

/** Each letter's place in the stream (0, 1, 2, …), or -1 for non-letters. */
export function letterPositions(text: string): number[] {
  let i = 0;
  return [...text].map((ch) => (isLetter(ch) ? i++ : -1));
}

/**
 * A substitution key is 26 letters: key[0] is what A becomes, key[1] what B becomes, and so on.
 */
export function isValidSubstitutionKey(key: string): boolean {
  return key.length === 26 && new Set(key).size === 26 && [...key].every(isLetter);
}

export function substitutionEncrypt(text: string, key: string): string {
  return [...text].map((ch) => (isLetter(ch) ? key[keyShift(ch)] : ch)).join('');
}

export function invertKey(key: string): string {
  const out = new Array<string>(26);
  [...key].forEach((c, i) => {
    out[keyShift(c)] = ALPHABET[i];
  });
  return out.join('');
}

export function substitutionDecrypt(text: string, key: string): string {
  return substitutionEncrypt(text, invertKey(key));
}

/**
 * Decodes with a partial guess: cipher letter → plain letter. Unknown letters come back as null.
 */
export function applyGuess(text: string, guess: Readonly<Record<string, string>>): (string | null)[] {
  return [...text].map((ch) => (isLetter(ch) ? (guess[ch] ?? null) : ch));
}

export function letterCounts(text: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const ch of ALPHABET) counts[ch] = 0;
  for (const ch of text) if (isLetter(ch)) counts[ch] += 1;
  return counts;
}

/** Letters by how often they appear, most first (ties alphabetical). Letters that don't appear are left out. */
export function lettersByFrequency(text: string): string[] {
  const counts = letterCounts(text);
  return [...ALPHABET].filter((c) => counts[c] > 0).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
}

/** Typical English letter frequencies, in percent (rounded, from large English text samples). */
export const ENGLISH_FREQUENCY: Readonly<Record<string, number>> = {
  E: 12.7, T: 9.1, A: 8.2, O: 7.5, I: 7.0, N: 6.7, S: 6.3, H: 6.1, R: 6.0, D: 4.3, L: 4.0, C: 2.8, U: 2.8,
  M: 2.4, W: 2.4, F: 2.2, G: 2.0, Y: 2.0, P: 1.9, B: 1.5, V: 1.0, K: 0.8, J: 0.15, X: 0.15, Q: 0.1, Z: 0.07,
};

/** English letters, most common first. */
export const ENGLISH_ORDER = Object.keys(ENGLISH_FREQUENCY).sort((a, b) => ENGLISH_FREQUENCY[b] - ENGLISH_FREQUENCY[a]);

/** Index of coincidence: the chance that two letters picked from the text match. English is about 0.066, random letters about 0.038. */
export const ENGLISH_IOC = 0.066;
export const RANDOM_IOC = 1 / 26;

export function indexOfCoincidence(text: string): number {
  const letters = lettersOnly(text);
  const n = letters.length;
  if (n < 2) return 0;
  const counts = letterCounts(letters);
  let sum = 0;
  for (const c of ALPHABET) sum += counts[c] * (counts[c] - 1);
  return sum / (n * (n - 1));
}

/** Splits the letters into `period` streams: stream i holds letters i, i + period, i + 2·period, … */
export function streams(text: string, period: number): string[] {
  const out = Array.from({ length: Math.max(1, period) }, () => '');
  [...lettersOnly(text)].forEach((c, i) => {
    out[i % out.length] += c;
  });
  return out;
}

/** The average index of coincidence of the streams for a guessed key length. It jumps when the guess is right. */
export function averageIoc(text: string, period: number): number {
  const s = streams(text, period);
  return s.reduce((t, x) => t + indexOfCoincidence(x), 0) / s.length;
}

export interface RepeatSpacing {
  run: string;
  spacing: number;
}

/**
 * Repeated 3-letter runs in the letters and how far apart their first two copies are (Kasiski's
 * method). Spacings tend to be multiples of the key length. Most repeated first, then nearest.
 */
export function repeatSpacings(text: string, limit = 3): RepeatSpacing[] {
  const letters = lettersOnly(text);
  const seen = new Map<string, number[]>();
  for (let i = 0; i + 3 <= letters.length; i++) {
    const run = letters.slice(i, i + 3);
    const at = seen.get(run);
    if (at) at.push(i);
    else seen.set(run, [i]);
  }
  const out: (RepeatSpacing & { count: number; first: number })[] = [];
  for (const [run, at] of seen) if (at.length >= 2) out.push({ run, spacing: at[1] - at[0], count: at.length, first: at[0] });
  out.sort((a, b) => b.count - a.count || a.first - b.first);
  return out.slice(0, limit).map(({ run, spacing }) => ({ run, spacing }));
}
