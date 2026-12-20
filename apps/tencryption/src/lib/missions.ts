/**
 * Generators and checks for the later files: deception, XOR pads, key exchange, the finale, and
 * the hashing and steganography bonus files. Like the cipher files, every puzzle comes from a seeded
 * Rng and is regenerated until its check passes.
 */
import { caesarEncrypt, lettersOnly, normalize, vigenereEncrypt } from './cipher.ts';
import { SMALL_PRIMES, bruteForceExponent, fingerprint, modPow, smallestPrimitiveRoot } from './exchange.ts';
import { digest, seal, toyHash } from './hash.ts';
import { PHRASES, joinPhrases, pickPhrase } from './phrases.ts';
import { rngInt, rngPick, rngShuffle, type Rng } from './random.ts';
import { columnarEncrypt, groupsOfFive, isPermutation } from './transposition.ts';
import { cribDrag, fromBytes, isPlainByte, toBytes, xorBytes } from './xor.ts';

const MAX_TRIES = 200;

function wordsOf(text: string): string[] {
  return text.split(/[^A-Z]+/).filter(Boolean);
}

/** Bank words of a given length range, each once. */
function bankWords(min: number, max: number): string[] {
  const out = new Set<string>();
  for (const p of PHRASES) for (const w of wordsOf(normalize(p))) if (w.length >= min && w.length <= max) out.add(w);
  return [...out].sort();
}

/** Swaps one letter of the text for a different one. */
function tamper(rng: Rng, text: string): string {
  const spots = [...text].map((c, i) => (c >= 'A' && c <= 'Z' ? i : -1)).filter((i) => i >= 0);
  const i = rngPick(rng, spots);
  const c = String.fromCharCode(65 + ((text.charCodeAt(i) - 65 + 1 + rngInt(rng, 25)) % 26));
  return text.slice(0, i) + c + text.slice(i + 1);
}

function nonIdentityOrder(rng: Rng, cols: number): number[] {
  for (;;) {
    const order = rngShuffle(
      rng,
      Array.from({ length: cols }, (_, i) => i)
    );
    if (order.some((v, i) => v !== i)) return order;
  }
}

// ---------- Envelopes (File 7 and the finale) ----------

export type EnvelopeRole = 'genuine' | 'decoy' | 'forged';
export type Mark = 'trust' | 'flag';

export interface Envelope {
  from: string;
  channel: string;
  /** The seal written on the envelope. Check it against the body. */
  seal: string;
  body: string;
  /** A short line on the envelope, such as a key or fingerprint. May be empty. */
  note: string;
  role: EnvelopeRole;
}

export interface StationRules {
  from: string;
  channel: string;
}

export const CALL_SIGNS: readonly string[] = ['RAVEN-4', 'HERON-7', 'OTTER-2', 'MAGPIE-9', 'BADGER-3', 'FALCON-6', 'MARTEN-5', 'PLOVER-8'];
export const CHANNELS: readonly string[] = ['Night channel', 'Dawn channel', 'Harbor channel', 'North channel'];
/** Forged requests: each one asks for a key or pad, which HQ never does. */
export const FORGED_REQUESTS: readonly string[] = [
  'HQ HERE. SEND THE PAD BACK TO DROP BOX NINE TONIGHT.',
  'URGENT. REPLY WITH YOUR KEY SO WE CAN CHECK IT.',
  'NEW ORDERS. READ YOUR KEY OUT ON THE OPEN LINE AT NOON.',
  'AUDIT TODAY. LEAVE YOUR PAD AT THE FRONT DESK.',
];

/** A call sign one character off: another digit, or a doubled letter. */
export function lookalike(rng: Rng, sign: string): string {
  const [name, digit] = sign.split('-');
  if (rngInt(rng, 2) === 0) return name + '-' + rngPick(rng, [...'123456789'].filter((d) => d !== digit));
  const i = 1 + rngInt(rng, name.length - 1);
  return name.slice(0, i) + name[i - 1] + name.slice(i) + '-' + digit;
}

export interface EnvelopeChecks {
  sender: boolean;
  channel: boolean;
  seal: boolean;
  /** The body asks for a key or pad. */
  request: boolean;
}

export function asksForKey(body: string): boolean {
  return /\b(KEY|PAD)\b/.test(body);
}

export function envelopeChecks(rules: StationRules, e: Envelope): EnvelopeChecks {
  return { sender: e.from === rules.from, channel: e.channel === rules.channel, seal: seal(e.body) === e.seal, request: asksForKey(e.body) };
}

export function passesRules(rules: StationRules, e: Envelope): boolean {
  const c = envelopeChecks(rules, e);
  return c.sender && c.channel && c.seal && !c.request;
}

/** The desk is right when the genuine envelope is trusted and the other two are flagged. */
export function isDeskSolved(envelopes: readonly Envelope[], marks: readonly (Mark | null)[]): boolean {
  return envelopes.length > 0 && envelopes.every((e, i) => marks[i] === (e.role === 'genuine' ? 'trust' : 'flag'));
}

function makeDesk(rng: Rng, genuineBody: string, genuineNote: string, decoyBody: string, decoyNote: string): { rules: StationRules; envelopes: Envelope[] } {
  const from = rngPick(rng, CALL_SIGNS);
  const channel = rngPick(rng, CHANNELS);
  const genuine: Envelope = { from, channel, seal: seal(genuineBody), body: genuineBody, note: genuineNote, role: 'genuine' };
  let decoy: Envelope = { from, channel, seal: seal(decoyBody), body: decoyBody, note: decoyNote, role: 'decoy' };
  const flaw = rngPick(rng, ['sender', 'channel', 'seal'] as const);
  if (flaw === 'sender') decoy = { ...decoy, from: lookalike(rng, from) };
  else if (flaw === 'channel') decoy = { ...decoy, channel: rngPick(rng, CHANNELS.filter((c) => c !== channel)) };
  else decoy = { ...decoy, body: tamper(rng, decoyBody) };
  const forgedBody = rngPick(rng, FORGED_REQUESTS);
  const forged: Envelope = { from, channel, seal: seal(forgedBody), body: forgedBody, note: '', role: 'forged' };
  return { rules: { from, channel }, envelopes: rngShuffle(rng, [genuine, decoy, forged]) };
}

/** One genuine envelope that passes every rule, a decoy that breaks exactly one, and a forged request. */
export function isSolvableDesk(rules: StationRules, envelopes: readonly Envelope[]): boolean {
  if (envelopes.length !== 3) return false;
  const by = (role: EnvelopeRole) => envelopes.filter((e) => e.role === role);
  const [genuine, decoy, forged] = [by('genuine'), by('decoy'), by('forged')];
  if (genuine.length !== 1 || decoy.length !== 1 || forged.length !== 1) return false;
  if (!passesRules(rules, genuine[0])) return false;
  const d = envelopeChecks(rules, decoy[0]);
  if (d.request || [d.sender, d.channel, d.seal].filter((ok) => !ok).length !== 1) return false;
  const f = envelopeChecks(rules, forged[0]);
  return f.sender && f.channel && f.seal && f.request;
}

// ---------- File 7: Deception ----------

export interface DeceptionPuzzle {
  kind: 'deception';
  rules: StationRules;
  envelopes: Envelope[];
  /** The genuine message: a shift cipher. */
  plain: string;
  cipher: string;
  shift: number;
}

export function isSolvableDeception(p: DeceptionPuzzle): boolean {
  const genuine = p.envelopes.find((e) => e.role === 'genuine');
  return (
    isSolvableDesk(p.rules, p.envelopes) &&
    genuine?.body === p.cipher &&
    Number.isInteger(p.shift) &&
    p.shift >= 1 &&
    p.shift <= 25 &&
    lettersOnly(p.plain).length >= 20 &&
    p.cipher === caesarEncrypt(p.plain, p.shift)
  );
}

export function makeDeception(rng: Rng): DeceptionPuzzle {
  for (let i = 0; i < MAX_TRIES; i++) {
    const plain = pickPhrase(rng, (t) => lettersOnly(t).length >= 20 && lettersOnly(t).length <= 50);
    const shift = 1 + rngInt(rng, 25);
    const cipher = caesarEncrypt(plain, shift);
    const decoyPlain = pickPhrase(rng, (t) => t !== plain && lettersOnly(t).length <= 50);
    const decoyBody = caesarEncrypt(decoyPlain, 1 + rngInt(rng, 25));
    const wrong = ((shift + 1 + rngInt(rng, 23)) % 25) + 1;
    if (wrong === shift) continue;
    const desk = makeDesk(rng, cipher, '', decoyBody, 'Key: shift ' + wrong);
    const puzzle: DeceptionPuzzle = { kind: 'deception', ...desk, plain, cipher, shift };
    if (isSolvableDeception(puzzle)) return puzzle;
  }
  throw new Error('No solvable deception puzzle');
}

// ---------- File 8: XOR and a reused pad ----------

export interface XorPuzzle {
  kind: 'xor';
  /** Step 1: a short word under a pad of the same length. */
  word: string;
  pad: number[];
  wordCipher: number[];
  /** Step 2: two messages sent with the same pad. */
  plain1: string;
  plain2: string;
  key: number[];
  c1: number[];
  c2: number[];
  /** A word known to be in message 1, with a space on each side of it there. */
  crib: string;
  /** Where the crib word starts in message 1. */
  cribAt: number;
  /** What message 2 reads under the crib: the recovered words. */
  plain: string;
}

/** Looks like a stretch of English: letters and spaces only, every word has a vowel, no four consonants in a row. */
export function looksLikeText(text: string): boolean {
  if (!/^[A-Z ]+$/.test(text)) return false;
  const words = text.split(' ').filter(Boolean);
  return words.length > 0 && words.every((w) => (w.length < 2 || /[AEIOUY]/.test(w)) && !/[^AEIOUY]{4}/.test(w));
}

/** The crib with its spaces, dragged so the word starts at `at` in message 1. */
export function dragCrib(p: Pick<XorPuzzle, 'c1' | 'c2' | 'crib'>, at: number): string {
  return fromBytes(cribDrag(xorBytes(p.c1, p.c2), ' ' + p.crib + ' ', at - 1));
}

/** Word start positions the slider can reach: the crib with a space each side must fit. */
export function cribRange(p: Pick<XorPuzzle, 'c1' | 'crib'>): { min: number; max: number } {
  return { min: 1, max: p.c1.length - p.crib.length - 1 };
}

const cleanLine = (s: string) => normalize(s).replace(/[^A-Z ]/g, '').replace(/\s+/g, ' ').trim();

function cutAtWord(s: string, n: number): string {
  if (s.length <= n) return s;
  const cut = s.lastIndexOf(' ', n);
  return s.slice(0, cut > 0 ? cut : n);
}

export function isSolvableXor(p: XorPuzzle): boolean {
  const n = p.plain1.length;
  if (p.word.length < 4 || p.pad.length !== p.word.length || p.pad.some((b) => b < 1 || b > 255)) return false;
  if (fromBytes(xorBytes(p.wordCipher, p.pad)) !== p.word) return false;
  if (p.plain2.length !== n || p.key.length !== n || p.plain1 === p.plain2) return false;
  if (fromBytes(xorBytes(p.c1, p.key)) !== p.plain1 || fromBytes(xorBytes(p.c2, p.key)) !== p.plain2) return false;
  if (p.crib.length < 4 || p.plain1.slice(p.cribAt - 1, p.cribAt + p.crib.length + 1) !== ' ' + p.crib + ' ') return false;
  const right = dragCrib(p, p.cribAt);
  if (right !== p.plain2.slice(p.cribAt - 1, p.cribAt + p.crib.length + 1) || !looksLikeText(right.trim()) || p.plain !== right.trim()) return false;
  if (lettersOnly(p.plain).length < 3) return false;
  const { min, max } = cribRange(p);
  for (let at = min; at <= max; at++) if (at !== p.cribAt && looksLikeText(dragCrib(p, at))) return false;
  return [...toBytes(p.plain1), ...toBytes(p.plain2)].every(isPlainByte);
}

const STEP_WORDS = bankWords(4, 6);

export function makeXor(rng: Rng): XorPuzzle {
  for (let i = 0; i < MAX_TRIES; i++) {
    const word = rngPick(rng, STEP_WORDS);
    const pad = Array.from({ length: word.length }, () => 1 + rngInt(rng, 255));
    const s1 = cleanLine(rngPick(rng, PHRASES));
    const s2 = cleanLine(rngPick(rng, PHRASES));
    if (s1 === s2) continue;
    const n = Math.min(34, s1.length, s2.length);
    let t1 = cutAtWord(s1, n);
    let t2 = cutAtWord(s2, n);
    const len = Math.max(t1.length, t2.length);
    t1 = t1.padEnd(len, ' ');
    t2 = t2.padEnd(len, ' ');
    // Crib candidates: words of 4+ letters with a space on each side in message 1.
    const spots: { w: string; at: number }[] = [];
    let at = 0;
    for (const w of t1.split(' ')) {
      if (w.length >= 4 && at > 0 && t1[at + w.length] === ' ') spots.push({ w, at });
      at += w.length + 1;
    }
    if (spots.length === 0) continue;
    const spot = rngPick(rng, spots);
    const key = Array.from({ length: len }, () => rngInt(rng, 256));
    const c1 = xorBytes(toBytes(t1), key);
    const c2 = xorBytes(toBytes(t2), key);
    const plain = fromBytes(cribDrag(xorBytes(c1, c2), ' ' + spot.w + ' ', spot.at - 1)).trim();
    const puzzle: XorPuzzle = {
      kind: 'xor',
      word,
      pad,
      wordCipher: xorBytes(toBytes(word), pad),
      plain1: t1,
      plain2: t2,
      key,
      c1,
      c2,
      crib: spot.w,
      cribAt: spot.at,
      plain,
    };
    if (isSolvableXor(puzzle)) return puzzle;
  }
  throw new Error('No solvable XOR puzzle');
}

// ---------- File 9: Key exchange ----------

export interface ExchangePuzzle {
  kind: 'exchange';
  p: number;
  g: number;
  /** Your (Alice's) secret: small, so you can multiply it out by hand. */
  a: number;
  b: number;
  A: number;
  B: number;
  shared: number;
  /** The middleperson's public number, sent as if it were Bob's. */
  M: number;
  plain: string;
}

export function isSolvableExchange(x: Omit<ExchangePuzzle, 'kind' | 'plain'>): boolean {
  const { p, g, a, b, A, B, shared, M } = x;
  if (!SMALL_PRIMES.includes(p) || smallestPrimitiveRoot(p) !== g) return false;
  if (a < 3 || a > 8 || b < 2 || b > p - 2) return false;
  if (A !== modPow(g, a, p) || B !== modPow(g, b, p)) return false;
  if (shared !== modPow(B, a, p) || shared !== modPow(A, b, p) || shared <= 1) return false;
  if (bruteForceExponent(g, A, p) !== a || A === B || M === B || M <= 1) return false;
  return fingerprint(p, g, B) !== fingerprint(p, g, M);
}

function exchangeNumbers(rng: Rng, maxA: number): Omit<ExchangePuzzle, 'kind' | 'plain'> {
  for (let i = 0; i < MAX_TRIES; i++) {
    const p = rngPick(rng, SMALL_PRIMES.filter((q) => q >= 29));
    const g = smallestPrimitiveRoot(p);
    const a = 3 + rngInt(rng, maxA - 2);
    const b = 2 + rngInt(rng, p - 3);
    const A = modPow(g, a, p);
    const B = modPow(g, b, p);
    const M = modPow(g, 2 + rngInt(rng, p - 3), p);
    const x = { p, g, a, b, A, B, shared: modPow(B, a, p), M };
    if (isSolvableExchange(x)) return x;
  }
  throw new Error('No solvable key exchange');
}

export function makeExchange(rng: Rng): ExchangePuzzle {
  const x = exchangeNumbers(rng, 8);
  return { kind: 'exchange', ...x, plain: String(x.shared) };
}

// ---------- File 10: the finale ----------

export const FINALE_KEYWORDS: readonly string[] = ['OWL', 'FOX', 'ELK', 'SPY', 'INK', 'KEY', 'ICE', 'FOG', 'JET', 'ORB'];

export interface FinalePuzzle {
  kind: 'finale';
  /** Stage 1: the envelopes. The genuine one carries the layered message and Bob's fingerprint. */
  rules: StationRules;
  envelopes: Envelope[];
  /** Stage 2: Vigenère first (spaces kept), then a columnar transposition of its letters. */
  plain: string;
  keyword: string;
  middle: string;
  order: number[];
  cipher: string;
  /** Stage 3: pick Bob's real key by its fingerprint, then work out the shared number. */
  exchange: Omit<ExchangePuzzle, 'kind' | 'plain'>;
  fingerprint: string;
}

export function isSolvableFinale(p: FinalePuzzle): boolean {
  const genuine = p.envelopes.find((e) => e.role === 'genuine');
  const x = p.exchange;
  return (
    isSolvableDesk(p.rules, p.envelopes) &&
    genuine?.body === groupsOfFive(p.cipher) &&
    genuine.note.endsWith(p.fingerprint) &&
    lettersOnly(p.plain).length >= 30 &&
    FINALE_KEYWORDS.includes(p.keyword) &&
    p.middle === vigenereEncrypt(p.plain, p.keyword) &&
    isPermutation(p.order) &&
    p.order.length >= 3 &&
    p.order.length <= 4 &&
    p.order.some((v, i) => v !== i) &&
    p.cipher === columnarEncrypt(p.middle, p.order) &&
    isSolvableExchange(x) &&
    x.a <= 6 &&
    fingerprint(x.p, x.g, x.B) === p.fingerprint &&
    !p.envelopes.some((e) => e.role !== 'genuine' && e.note.endsWith(p.fingerprint))
  );
}

export function makeFinale(rng: Rng): FinalePuzzle {
  for (let i = 0; i < MAX_TRIES; i++) {
    const plain = pickPhrase(rng, (t) => lettersOnly(t).length >= 30 && lettersOnly(t).length <= 52);
    const keyword = rngPick(rng, FINALE_KEYWORDS);
    const middle = vigenereEncrypt(plain, keyword);
    const order = nonIdentityOrder(rng, 3 + rngInt(rng, 2));
    const cipher = columnarEncrypt(middle, order);
    const exchange = exchangeNumbers(rng, 6);
    const fp = fingerprint(exchange.p, exchange.g, exchange.B);
    const wrongFp = fingerprint(exchange.p, exchange.g, exchange.M);
    const decoyPlain = pickPhrase(rng, (t) => t !== plain && lettersOnly(t).length <= 52);
    const decoyBody = groupsOfFive(columnarEncrypt(vigenereEncrypt(decoyPlain, rngPick(rng, FINALE_KEYWORDS)), nonIdentityOrder(rng, 3)));
    const desk = makeDesk(rng, groupsOfFive(cipher), 'Bob’s fingerprint: ' + fp, decoyBody, 'Bob’s fingerprint: ' + wrongFp);
    const puzzle: FinalePuzzle = { kind: 'finale', ...desk, plain, keyword, middle, order, cipher, exchange, fingerprint: fp };
    if (isSolvableFinale(puzzle)) return puzzle;
  }
  throw new Error('No solvable finale');
}

// ---------- Bonus: hashing ----------

export interface HashPuzzle {
  kind: 'hashing';
  /** Beat 1: the trusted digest and three copies, one of them altered. */
  original: string;
  trusted: string;
  copies: string[];
  altered: number;
  /** Beat 2: a 4-letter word and its toy hash. Find a different word with the same hash. */
  word: string;
  target: string;
  plain: string;
}

const HASH_WORDS = bankWords(4, 4);

export function isCollision(p: Pick<HashPuzzle, 'word' | 'target'>, candidate: string): boolean {
  return /^[A-Z]{4}$/.test(candidate) && candidate !== p.word && toyHash(candidate) === p.target;
}

export function isSolvableHash(p: HashPuzzle): boolean {
  if (p.copies.length !== 3 || p.altered < 0 || p.altered > 2 || p.trusted !== digest(p.original)) return false;
  if (!p.copies.every((c, i) => (digest(c) === p.trusted) === (i !== p.altered))) return false;
  if (p.copies[p.altered] === p.original || p.copies[p.altered].length !== p.original.length) return false;
  return /^[A-Z]{4}$/.test(p.word) && p.target === toyHash(p.word) && p.plain === p.original;
}

export function makeHash(rng: Rng): HashPuzzle {
  for (let i = 0; i < MAX_TRIES; i++) {
    const original = pickPhrase(rng, (t) => lettersOnly(t).length >= 20 && lettersOnly(t).length <= 44);
    const altered = rngInt(rng, 3);
    const copies = [0, 1, 2].map((k) => (k === altered ? tamper(rng, original) : original));
    const word = rngPick(rng, HASH_WORDS);
    const puzzle: HashPuzzle = { kind: 'hashing', original, trusted: digest(original), copies, altered, word, target: toyHash(word), plain: original };
    if (isSolvableHash(puzzle)) return puzzle;
  }
  throw new Error('No solvable hashing puzzle');
}

// ---------- Bonus: steganography ----------

export const STEGO_WORDS: readonly string[] = [
  'BRIDGE', 'HARBOR', 'LANTERN', 'TUNNEL', 'GARDEN', 'MARKET', 'CHAPEL', 'ORCHARD', 'ISLAND', 'STATION',
  'CANAL', 'TOWER', 'FERRY', 'CELLAR', 'ATTIC', 'BAKERY', 'STABLE', 'BEACON', 'QUARRY', 'TEMPLE',
];

export interface StegoPuzzle {
  kind: 'stego';
  /** The cover memo. It reads normally. */
  cover: string;
  /** Indexes in the cover of the letters set a hair apart: they spell the hidden word. */
  marks: number[];
  hidden: string;
  choices: string[];
  plain: string;
}

function isSubsequence(word: string, text: string): boolean {
  let j = 0;
  for (const c of text) if (j < word.length && c === word[j]) j++;
  return j === word.length;
}

/** First letters of the cover's words: the obvious place to look, and a red herring here. */
export function firstLetters(cover: string): string {
  return wordsOf(cover).map((w) => w[0]).join('');
}

export function readMarks(cover: string, marks: readonly number[]): string {
  return marks.map((i) => cover[i] ?? '').join('');
}

export function isSolvableStego(p: StegoPuzzle): boolean {
  if (lettersOnly(p.cover).length < 60 || !STEGO_WORDS.includes(p.hidden)) return false;
  if (!p.marks.every((m, i) => i === 0 || m > p.marks[i - 1])) return false;
  if (readMarks(p.cover, p.marks) !== p.hidden || p.plain !== p.hidden) return false;
  if (p.choices.length !== 3 || new Set(p.choices).size !== 3 || !p.choices.includes(p.hidden)) return false;
  return !firstLetters(p.cover).includes(p.hidden);
}

export function makeStego(rng: Rng): StegoPuzzle {
  for (let i = 0; i < MAX_TRIES; i++) {
    const cover = joinPhrases(rng, 2 + rngInt(rng, 2));
    const fits = STEGO_WORDS.filter((w) => isSubsequence(w, cover));
    if (fits.length === 0) continue;
    const hidden = rngPick(rng, fits);
    // Spread the marks: each letter goes near its share of the memo, while the rest still fits after it.
    const marks: number[] = [];
    let prev = -1;
    for (let j = 0; j < hidden.length; j++) {
      const target = ((j + 0.5) * cover.length) / hidden.length;
      let best = -1;
      for (let k = prev + 1; k < cover.length; k++) {
        if (cover[k] !== hidden[j] || !isSubsequence(hidden.slice(j + 1), cover.slice(k + 1))) continue;
        if (best < 0 || Math.abs(k - target) < Math.abs(best - target)) best = k;
      }
      marks.push(best);
      prev = best;
    }
    const others = rngShuffle(
      rng,
      STEGO_WORDS.filter((w) => w !== hidden)
    ).slice(0, 2);
    const puzzle: StegoPuzzle = { kind: 'stego', cover, marks, hidden, choices: rngShuffle(rng, [hidden, ...others]), plain: hidden };
    if (isSolvableStego(puzzle)) return puzzle;
  }
  throw new Error('No solvable steganography puzzle');
}
