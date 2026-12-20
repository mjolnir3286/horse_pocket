/**
 * Puzzle generation for the campaign files and the daily. Every puzzle comes from a seeded Rng,
 * and each generator retries until its solvability check passes, so a seed always makes the same
 * puzzle and every puzzle can be cracked.
 */
import {
  ALPHABET,
  ENGLISH_ORDER,
  caesarEncrypt,
  isValidSubstitutionKey,
  letterCounts,
  lettersByFrequency,
  lettersOnly,
  normalize,
  substitutionEncrypt,
  vigenereEncrypt,
} from './cipher.ts';
import { PHRASES } from './phrases.ts';
import { createRng, rngInt, rngPick, rngShuffle, type Rng } from './random.ts';

export type CipherKind = 'caesar' | 'substitution' | 'frequency' | 'vigenere';

export interface CaesarPuzzle {
  kind: 'caesar';
  plain: string;
  cipher: string;
  shift: number;
}

export interface SubstitutionPuzzle {
  kind: 'substitution' | 'frequency';
  plain: string;
  cipher: string;
  /** key[i] is what ALPHABET[i] becomes. */
  key: string;
  /** Cipher letters whose plain letter is given (locked on the board). */
  givens: string[];
}

export interface VigenerePuzzle {
  kind: 'vigenere';
  plain: string;
  cipher: string;
  keyword: string;
}

export type Puzzle = CaesarPuzzle | SubstitutionPuzzle | VigenerePuzzle;

export const KINDS: readonly CipherKind[] = ['caesar', 'substitution', 'frequency', 'vigenere'];

export interface LevelInfo {
  level: number;
  kind: CipherKind;
  title: string;
  /** Machine part the level adds. */
  part: string;
}

export const LEVELS: readonly LevelInfo[] = [
  { level: 1, kind: 'caesar', title: 'The Shift', part: 'Shift wheel' },
  { level: 2, kind: 'substitution', title: 'The Swap', part: 'Swap board' },
  { level: 3, kind: 'frequency', title: 'The Count', part: 'Letter counter' },
  { level: 4, kind: 'vigenere', title: 'The Wheels', part: 'Wheel bank' },
];

export const KIND_LABEL: Readonly<Record<CipherKind, string>> = {
  caesar: 'Shift',
  substitution: 'Swap',
  frequency: 'Count',
  vigenere: 'Wheels',
};

/** Code words for the wheel bank: 3–4 letters, no A (a zero shift), at least two different letters. */
export const KEYWORDS: readonly string[] = [
  'OWL', 'FOX', 'ELK', 'SPY', 'INK', 'KEY', 'ICE', 'FOG', 'MIST', 'ECHO', 'LYNX',
  'RUNE', 'SILK', 'TIDE', 'WREN', 'COIN', 'GOLD', 'MOTH', 'PIKE', 'VEIL',
];

const MAX_TRIES = 200;

function distinctLetters(text: string): string[] {
  return [...new Set(lettersOnly(text))];
}

/** A scrambled alphabet where no letter stays itself. */
export function derangedKey(rng: Rng): string {
  for (;;) {
    const key = rngShuffle(rng, [...ALPHABET]);
    if (key.every((c, i) => c !== ALPHABET[i])) return key.join('');
  }
}

// ---------- Solvability checks ----------

export function isSolvableCaesar(p: CaesarPuzzle): boolean {
  return (
    Number.isInteger(p.shift) &&
    p.shift >= 1 &&
    p.shift <= 25 &&
    lettersOnly(p.plain).length >= 20 &&
    p.cipher === caesarEncrypt(p.plain, p.shift) &&
    p.cipher !== p.plain
  );
}

/** Enough letters and words to read the rest from word shapes, with a few letters still to find. */
export function isSolvableSubstitution(p: SubstitutionPuzzle): boolean {
  if (!isValidSubstitutionKey(p.key)) return false;
  if ([...p.key].some((c, i) => c === ALPHABET[i])) return false;
  if (p.cipher !== substitutionEncrypt(p.plain, p.key)) return false;
  const present = new Set(distinctLetters(p.cipher));
  if (!p.givens.every((g) => present.has(g))) return false;
  if (new Set(p.givens).size !== p.givens.length) return false;
  const unknown = present.size - p.givens.length;
  if (p.kind === 'substitution') {
    return lettersOnly(p.plain).length >= 30 && present.size >= 12 && unknown >= 4 && p.givens.length >= Math.ceil(present.size / 3);
  }
  return p.givens.length === 0 && hasFrequencySignal(p.plain);
}

/**
 * The plaintext has a clear frequency signal: long enough, many different letters, the most
 * common letter is E or T with no tie, and the top four letters are all common English letters.
 * Then the tallest bars in the counter point the right way.
 */
export function hasFrequencySignal(plain: string): boolean {
  const letters = lettersOnly(plain);
  if (letters.length < 110) return false;
  const order = lettersByFrequency(plain);
  if (order.length < 16) return false;
  const counts = letterCounts(plain);
  const [first, second] = order;
  if (first !== 'E' && first !== 'T') return false;
  if (counts[first] <= counts[second]) return false;
  const common = new Set(ENGLISH_ORDER.slice(0, 9));
  return order.slice(0, 4).every((c) => common.has(c));
}

export function isSolvableVigenere(p: VigenerePuzzle): boolean {
  const k = p.keyword;
  return (
    k.length >= 3 &&
    k.length <= 4 &&
    /^[B-Z]+$/.test(k) &&
    new Set(k).size >= 2 &&
    lettersOnly(p.plain).length >= k.length * 10 &&
    p.cipher === vigenereEncrypt(p.plain, k)
  );
}

export function isSolvable(p: Puzzle): boolean {
  switch (p.kind) {
    case 'caesar':
      return isSolvableCaesar(p);
    case 'substitution':
    case 'frequency':
      return isSolvableSubstitution(p);
    case 'vigenere':
      return isSolvableVigenere(p);
  }
}

// ---------- Generators ----------

function pickPhrase(rng: Rng, ok: (plain: string) => boolean): string {
  for (let i = 0; i < MAX_TRIES; i++) {
    const plain = normalize(rngPick(rng, PHRASES));
    if (ok(plain)) return plain;
  }
  return normalize(PHRASES.find((p) => ok(normalize(p))) ?? PHRASES[0]);
}

export function makeCaesar(rng: Rng): CaesarPuzzle {
  for (let i = 0; i < MAX_TRIES; i++) {
    const plain = pickPhrase(rng, (p) => lettersOnly(p).length >= 20);
    const shift = 1 + rngInt(rng, 25);
    const puzzle: CaesarPuzzle = { kind: 'caesar', plain, cipher: caesarEncrypt(plain, shift), shift };
    if (isSolvableCaesar(puzzle)) return puzzle;
  }
  throw new Error('No solvable Caesar puzzle');
}

export function makeSubstitution(rng: Rng): SubstitutionPuzzle {
  for (let i = 0; i < MAX_TRIES; i++) {
    const plain = pickPhrase(rng, (p) => lettersOnly(p).length >= 30 && distinctLetters(p).length >= 12);
    const key = derangedKey(rng);
    const cipher = substitutionEncrypt(plain, key);
    const present = distinctLetters(cipher);
    const givenCount = Math.ceil(present.length * 0.45);
    const givens = rngShuffle(rng, present).slice(0, givenCount).sort();
    const puzzle: SubstitutionPuzzle = { kind: 'substitution', plain, cipher, key, givens };
    if (isSolvableSubstitution(puzzle)) return puzzle;
  }
  throw new Error('No solvable substitution puzzle');
}

export function makeFrequency(rng: Rng): SubstitutionPuzzle {
  for (let i = 0; i < MAX_TRIES; i++) {
    const picks = rngShuffle(rng, PHRASES).slice(0, 3 + rngInt(rng, 2));
    const plain = normalize(picks.join(' '));
    if (!hasFrequencySignal(plain)) continue;
    const key = derangedKey(rng);
    const puzzle: SubstitutionPuzzle = { kind: 'frequency', plain, cipher: substitutionEncrypt(plain, key), key, givens: [] };
    if (isSolvableSubstitution(puzzle)) return puzzle;
  }
  throw new Error('No solvable frequency puzzle');
}

export function makeVigenere(rng: Rng): VigenerePuzzle {
  for (let i = 0; i < MAX_TRIES; i++) {
    const keyword = rngPick(rng, KEYWORDS);
    const plain = pickPhrase(rng, (p) => lettersOnly(p).length >= keyword.length * 10);
    const puzzle: VigenerePuzzle = { kind: 'vigenere', plain, cipher: vigenereEncrypt(plain, keyword), keyword };
    if (isSolvableVigenere(puzzle)) return puzzle;
  }
  throw new Error('No solvable Vigenère puzzle');
}

export function makePuzzle(kind: CipherKind, rng: Rng): Puzzle {
  switch (kind) {
    case 'caesar':
      return makeCaesar(rng);
    case 'substitution':
      return makeSubstitution(rng);
    case 'frequency':
      return makeFrequency(rng);
    case 'vigenere':
      return makeVigenere(rng);
  }
}

/** The puzzle for a campaign file in a run. The same seed and level always make the same puzzle. */
export function campaignPuzzle(seed: string, level: number): Puzzle {
  const info = LEVELS.find((l) => l.level === level) ?? LEVELS[0];
  return makePuzzle(info.kind, createRng('run:' + seed + ':' + info.level));
}

/** The daily puzzle for a local date (YYYY-MM-DD): the same for everyone that day. */
export function dailyPuzzle(dateKey: string): Puzzle {
  const rng = createRng('daily:' + dateKey);
  return makePuzzle(rngPick(rng, KINDS), rng);
}

// ---------- Checking answers ----------

export function isCaesarSolved(p: CaesarPuzzle, shift: number): boolean {
  return ((shift % 26) + 26) % 26 === p.shift;
}

/** guess maps cipher letters to plain letters. Solved when the decoded text matches. */
export function isSubstitutionSolved(p: SubstitutionPuzzle, guess: Readonly<Record<string, string>>): boolean {
  return [...p.cipher].every((ch, i) => !/[A-Z]/.test(ch) || guess[ch] === p.plain[i]);
}

export function isVigenereSolved(p: VigenerePuzzle, wheels: readonly number[]): boolean {
  return wheels.length === p.keyword.length && [...p.keyword].every((c, i) => ALPHABET[((wheels[i] % 26) + 26) % 26] === c);
}

/** The plain letter for each given cipher letter. */
export function givenGuess(p: SubstitutionPuzzle): Record<string, string> {
  const out: Record<string, string> = {};
  for (const g of p.givens) out[g] = ALPHABET[p.key.indexOf(g)];
  return out;
}
