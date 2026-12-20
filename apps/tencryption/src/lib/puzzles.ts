/**
 * Puzzle generation for the campaign files and the daily. Every puzzle comes from a seeded Rng,
 * and each generator retries until its solvability check passes, so a seed always makes the same
 * puzzle and every puzzle can be cracked.
 */
import {
  ALPHABET,
  ENGLISH_ORDER,
  averageIoc,
  caesarEncrypt,
  isValidSubstitutionKey,
  letterCounts,
  lettersByFrequency,
  lettersOnly,
  normalize,
  substitutionEncrypt,
  vigenereDecrypt,
  vigenereEncrypt,
} from './cipher.ts';
import {
  isSolvableDeception,
  isSolvableExchange,
  isSolvableFinale,
  isSolvableHash,
  isSolvableStego,
  isSolvableXor,
  makeDeception,
  makeExchange,
  makeFinale,
  makeHash,
  makeStego,
  makeXor,
  type DeceptionPuzzle,
  type ExchangePuzzle,
  type FinalePuzzle,
  type HashPuzzle,
  type StegoPuzzle,
  type XorPuzzle,
} from './missions.ts';
import { PHRASES, joinPhrases, pickPhrase } from './phrases.ts';
import { createRng, rngInt, rngPick, rngShuffle, type Rng } from './random.ts';
import { columnarEncrypt, isPermutation, padLetters } from './transposition.ts';

/** The four cipher machines from the first files. */
export type ClassicKind = 'caesar' | 'substitution' | 'frequency' | 'vigenere';

export type CipherKind =
  | ClassicKind
  | 'breaking'
  | 'transposition'
  | 'deception'
  | 'xor'
  | 'exchange'
  | 'finale'
  | 'hashing'
  | 'stego';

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

/** Vigenère with the key length unknown: find it, then tune the wheels. */
export interface BreakingPuzzle {
  kind: 'breaking';
  plain: string;
  cipher: string;
  keyword: string;
}

/** Columnar transposition: the letters are all there, out of order. */
export interface TranspositionPuzzle {
  kind: 'transposition';
  plain: string;
  /** Letters only, sent column by column. */
  cipher: string;
  /** order[j] is the grid column sent j-th. */
  order: number[];
}

export type Puzzle =
  | CaesarPuzzle
  | SubstitutionPuzzle
  | VigenerePuzzle
  | BreakingPuzzle
  | TranspositionPuzzle
  | DeceptionPuzzle
  | XorPuzzle
  | ExchangePuzzle
  | FinalePuzzle
  | HashPuzzle
  | StegoPuzzle;

export type {
  DeceptionPuzzle,
  ExchangePuzzle,
  FinalePuzzle,
  HashPuzzle,
  StegoPuzzle,
  XorPuzzle,
} from './missions.ts';

/** The kinds a daily draws from: each one fits on a single screen. */
export const DAILY_KINDS: readonly CipherKind[] = [
  'caesar',
  'substitution',
  'frequency',
  'vigenere',
  'breaking',
  'transposition',
  'hashing',
  'stego',
];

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
  { level: 5, kind: 'breaking', title: 'The Pattern', part: 'Key length' },
  { level: 6, kind: 'transposition', title: 'The Grid', part: 'Column grid' },
  { level: 7, kind: 'deception', title: 'The Envelopes', part: 'Seal check' },
  { level: 8, kind: 'xor', title: 'The Pad', part: 'XOR strip' },
  { level: 9, kind: 'exchange', title: 'The Handshake', part: 'Key exchange' },
  { level: 10, kind: 'finale', title: 'The Finale', part: 'The full machine' },
];

/** The last campaign file. Winning it unlocks the title reveal. */
export const FINAL_LEVEL = 10;

export type BonusId = 'hashing' | 'stego';

export interface BonusInfo {
  id: BonusId;
  kind: CipherKind;
  title: string;
  part: string;
}

/** Bonus files: open from the start, outside the campaign order. */
export const BONUS_FILES: readonly BonusInfo[] = [
  { id: 'hashing', kind: 'hashing', title: 'The Digest', part: 'Hash check' },
  { id: 'stego', kind: 'stego', title: 'The Cover', part: 'Inspector lens' },
];

export const KIND_LABEL: Readonly<Record<CipherKind, string>> = {
  caesar: 'Shift',
  substitution: 'Swap',
  frequency: 'Count',
  vigenere: 'Wheels',
  breaking: 'Key length',
  transposition: 'Grid',
  deception: 'Envelopes',
  xor: 'Pad',
  exchange: 'Handshake',
  finale: 'Finale',
  hashing: 'Digest',
  stego: 'Cover',
};

/** Keywords for breaking Vigenère: 3–5 letters, no A, at least two different letters. */
export const BREAK_KEYWORDS: readonly string[] = [
  'OWL', 'FOX', 'ELK', 'SPY', 'INK', 'KEY', 'ICE', 'FOG', 'MIST', 'ECHO', 'LYNX', 'RUNE', 'SILK', 'TIDE',
  'WREN', 'MOTH', 'PIKE', 'VEIL', 'RIVER', 'STONE', 'FROST', 'CLOUD', 'LIGHT', 'NIGHT', 'SHORE', 'EMBER', 'TIGER', 'QUILT',
];

/** Key lengths the analyzer and the wheel count go through. */
export const MIN_PERIOD = 2;
export const MAX_PERIOD = 7;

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

/**
 * The key length shows up in the analyzer: the true length's bars stand clearly above every
 * length that isn't a multiple of it, so the smallest tall bar is the answer.
 */
export function hasPeriodSignal(cipher: string, period: number): boolean {
  const top = averageIoc(cipher, period);
  if (top < 0.054) return false;
  for (let n = MIN_PERIOD; n <= MAX_PERIOD; n++) {
    if (n % period === 0) continue;
    if (averageIoc(cipher, n) > top - 0.012) return false;
  }
  return true;
}

export function isSolvableBreaking(p: BreakingPuzzle): boolean {
  const k = p.keyword;
  return (
    k.length >= 3 &&
    k.length <= 5 &&
    /^[B-Z]+$/.test(k) &&
    new Set(k).size >= 2 &&
    lettersOnly(p.plain).length >= 120 &&
    p.cipher === vigenereEncrypt(p.plain, k) &&
    hasPeriodSignal(p.cipher, k.length)
  );
}

export function isSolvableTransposition(p: TranspositionPuzzle): boolean {
  const cols = p.order.length;
  const letters = lettersOnly(p.plain).length;
  return (
    cols >= 3 &&
    cols <= 5 &&
    isPermutation(p.order) &&
    p.order.some((v, i) => v !== i) &&
    letters >= 24 &&
    padLetters(p.plain, cols).length / cols >= 5 &&
    p.cipher === columnarEncrypt(p.plain, p.order)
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
    case 'breaking':
      return isSolvableBreaking(p);
    case 'transposition':
      return isSolvableTransposition(p);
    case 'deception':
      return isSolvableDeception(p);
    case 'xor':
      return isSolvableXor(p);
    case 'exchange':
      return isSolvableExchange(p) && p.plain === String(p.shared);
    case 'finale':
      return isSolvableFinale(p);
    case 'hashing':
      return isSolvableHash(p);
    case 'stego':
      return isSolvableStego(p);
  }
}

// ---------- Generators ----------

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

export function makeBreaking(rng: Rng): BreakingPuzzle {
  for (let i = 0; i < MAX_TRIES; i++) {
    const keyword = rngPick(rng, BREAK_KEYWORDS);
    const plain = joinPhrases(rng, 3 + rngInt(rng, 2));
    const puzzle: BreakingPuzzle = { kind: 'breaking', plain, cipher: vigenereEncrypt(plain, keyword), keyword };
    if (isSolvableBreaking(puzzle)) return puzzle;
  }
  throw new Error('No solvable key-length puzzle');
}

export function makeTransposition(rng: Rng, cols?: number): TranspositionPuzzle {
  for (let i = 0; i < MAX_TRIES; i++) {
    const n = cols ?? 3 + rngInt(rng, 3);
    const plain = pickPhrase(rng, (p) => lettersOnly(p).length >= 5 * n && lettersOnly(p).length <= 60);
    const order = rngShuffle(
      rng,
      Array.from({ length: n }, (_, k) => k)
    );
    const puzzle: TranspositionPuzzle = { kind: 'transposition', plain, cipher: columnarEncrypt(plain, order), order };
    if (isSolvableTransposition(puzzle)) return puzzle;
  }
  throw new Error('No solvable transposition puzzle');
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
    case 'breaking':
      return makeBreaking(rng);
    case 'transposition':
      return makeTransposition(rng);
    case 'deception':
      return makeDeception(rng);
    case 'xor':
      return makeXor(rng);
    case 'exchange':
      return makeExchange(rng);
    case 'finale':
      return makeFinale(rng);
    case 'hashing':
      return makeHash(rng);
    case 'stego':
      return makeStego(rng);
  }
}

/** The puzzle for a campaign file in a run. The same seed and level always make the same puzzle. */
export function campaignPuzzle(seed: string, level: number): Puzzle {
  const info = LEVELS.find((l) => l.level === level) ?? LEVELS[0];
  const rng = createRng('run:' + seed + ':' + info.level);
  // File 6 uses 4 or 5 columns; transposition dailies can use 3–5.
  if (info.kind === 'transposition') return makeTransposition(rng, 4 + rngInt(rng, 2));
  return makePuzzle(info.kind, rng);
}

/** A bonus file's puzzle for a run seed. */
export function bonusPuzzle(seed: string, id: BonusId): Puzzle {
  const info = BONUS_FILES.find((b) => b.id === id) ?? BONUS_FILES[0];
  return makePuzzle(info.kind, createRng('bonus:' + seed + ':' + info.id));
}

/** The daily puzzle for a local date (YYYY-MM-DD): the same for everyone that day. */
export function dailyPuzzle(dateKey: string): Puzzle {
  const rng = createRng('daily:' + dateKey);
  return makePuzzle(rngPick(rng, DAILY_KINDS), rng);
}

// ---------- Checking answers ----------

export function isCaesarSolved(p: Pick<CaesarPuzzle, 'shift'>, shift: number): boolean {
  return ((shift % 26) + 26) % 26 === p.shift;
}

/** guess maps cipher letters to plain letters. Solved when the decoded text matches. */
export function isSubstitutionSolved(p: SubstitutionPuzzle, guess: Readonly<Record<string, string>>): boolean {
  return [...p.cipher].every((ch, i) => !/[A-Z]/.test(ch) || guess[ch] === p.plain[i]);
}

export function isVigenereSolved(p: VigenerePuzzle, wheels: readonly number[]): boolean {
  return wheels.length === p.keyword.length && [...p.keyword].every((c, i) => ALPHABET[((wheels[i] % 26) + 26) % 26] === c);
}

/** Solved when the wheels read the whole message, whatever their number (a multiple of the key length works too). */
export function isBreakingSolved(p: BreakingPuzzle, wheels: readonly number[]): boolean {
  return wheels.length > 0 && vigenereDecrypt(p.cipher, wheels.map((w) => ALPHABET[((w % 26) + 26) % 26]).join('')) === p.plain;
}

/** The plain letter for each given cipher letter. */
export function givenGuess(p: SubstitutionPuzzle): Record<string, string> {
  const out: Record<string, string> = {};
  for (const g of p.givens) out[g] = ALPHABET[p.key.indexOf(g)];
  return out;
}
