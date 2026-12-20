import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALPHABET, caesarDecrypt, lettersOnly, substitutionDecrypt, vigenereDecrypt } from './cipher.ts';
import { fromBytes, xorBytes } from './xor.ts';
import { columnarDecrypt } from './transposition.ts';
import { readMarks } from './missions.ts';
import { hintsFor } from './hints.ts';
import { PHRASES } from './phrases.ts';
import {
  BONUS_FILES,
  DAILY_KINDS,
  KEYWORDS,
  LEVELS,
  bonusPuzzle,
  campaignPuzzle,
  dailyPuzzle,
  givenGuess,
  hasFrequencySignal,
  isCaesarSolved,
  isSolvable,
  isSolvableCaesar,
  isSolvableSubstitution,
  isSolvableVigenere,
  isSubstitutionSolved,
  isVigenereSolved,
  makeCaesar,
  makeFrequency,
  makeSubstitution,
  makeVigenere,
  type Puzzle,
} from './puzzles.ts';
import { createRng, formatSeed, localDateKey, makeSeed, parseSeed, rngInt } from './random.ts';

const seedRng = createRng('test seeds');
const SEEDS = Array.from({ length: 40 }, () => makeSeed((n) => rngInt(seedRng, n)));

test('the seeded PRNG is repeatable and different seeds differ', () => {
  const a = createRng('ABCD2345');
  const b = createRng('ABCD2345');
  const c = createRng('ABCD2346');
  const xs = Array.from({ length: 20 }, () => a());
  const ys = Array.from({ length: 20 }, () => b());
  const zs = Array.from({ length: 20 }, () => c());
  assert.deepEqual(xs, ys);
  assert.notDeepEqual(xs, zs);
  assert.ok(xs.every((x) => x >= 0 && x < 1));
  const rng = createRng('spread');
  const buckets = new Array(10).fill(0);
  for (let i = 0; i < 5000; i++) buckets[rngInt(rng, 10)]++;
  assert.ok(buckets.every((n) => n > 400 && n < 600), String(buckets));
});

test('run seeds parse, format and reject bad input', () => {
  assert.equal(parseSeed('kx7q-2m9d'), 'KX7Q2M9D');
  assert.equal(formatSeed('KX7Q2M9D'), 'KX7Q-2M9D');
  assert.equal(parseSeed('short'), null);
  assert.equal(parseSeed('ABCD-EFG1'), null); // 1 isn't a seed character
  assert.equal(makeSeed(() => 0), 'AAAAAAAA');
});

test('the same seed and level always make the same puzzle', () => {
  for (const seed of SEEDS.slice(0, 10)) {
    for (const l of LEVELS) {
      assert.deepEqual(campaignPuzzle(seed, l.level), campaignPuzzle(seed, l.level));
      assert.equal(campaignPuzzle(seed, l.level).kind, l.kind);
    }
  }
  const runs = new Set(SEEDS.map((s) => campaignPuzzle(s, 1).cipher));
  assert.ok(runs.size > 20, 'seeds should give varied runs');
});

test('the daily is the same for a date, changes across dates, and draws from every daily kind', () => {
  assert.deepEqual(dailyPuzzle('2026-12-19'), dailyPuzzle('2026-12-19'));
  const days = Array.from({ length: 150 }, (_, i) => localDateKey(new Date(2026, 11, 1 + i)));
  const puzzles = days.map(dailyPuzzle);
  assert.ok(new Set(puzzles.map((p) => JSON.stringify(p))).size > 140);
  const kinds = new Set(puzzles.map((p) => p.kind));
  assert.deepEqual([...kinds].sort(), [...DAILY_KINDS].sort());
  assert.deepEqual([...DAILY_KINDS].sort(), ['breaking', 'caesar', 'frequency', 'hashing', 'stego', 'substitution', 'transposition', 'vigenere']);
  assert.equal(localDateKey(new Date(2027, 0, 5)), '2027-01-05');
});

/** What a puzzle decodes to with its own answer, to compare with its plaintext. */
function decodes(p: Puzzle): string {
  switch (p.kind) {
    case 'caesar':
      return caesarDecrypt(p.cipher, p.shift);
    case 'vigenere':
    case 'breaking':
      return vigenereDecrypt(p.cipher, p.keyword);
    case 'substitution':
    case 'frequency':
      return substitutionDecrypt(p.cipher, p.key);
    case 'transposition':
      return columnarDecrypt(p.cipher, p.order).slice(0, lettersOnly(p.plain).length) === lettersOnly(p.plain) ? p.plain : '';
    case 'deception':
      return caesarDecrypt(p.cipher, p.shift);
    case 'xor':
      return fromBytes(xorBytes(p.c2, p.key)).slice(p.cribAt - 1, p.cribAt + p.crib.length + 1).trim();
    case 'exchange':
      return String(p.shared);
    case 'finale':
      return columnarDecrypt(p.cipher, p.order).startsWith(lettersOnly(p.middle)) ? vigenereDecrypt(p.middle, p.keyword) : '';
    case 'hashing':
      return p.original;
    case 'stego':
      return readMarks(p.cover, p.marks);
  }
}

test('every generated puzzle passes its solvability check and decodes to its plaintext', () => {
  const all: Puzzle[] = [];
  for (const seed of SEEDS) for (const l of LEVELS) all.push(campaignPuzzle(seed, l.level));
  for (const seed of SEEDS) for (const b of BONUS_FILES) all.push(bonusPuzzle(seed, b.id));
  for (let i = 0; i < 120; i++) all.push(dailyPuzzle(localDateKey(new Date(2026, 0, 1 + i))));
  assert.ok(all.length >= 40 * 12 + 120);
  for (const p of all) {
    assert.ok(isSolvable(p), p.kind + ': ' + JSON.stringify(p).slice(0, 200));
    assert.equal(decodes(p), p.plain, p.kind);
    if ('cipher' in p) assert.notEqual(p.cipher, p.plain);
    assert.ok(hintsFor(p).length >= 2, p.kind);
  }
});

test('Caesar: non-zero shift only, and the right shift solves it', () => {
  for (let i = 0; i < 50; i++) {
    const p = makeCaesar(createRng('c' + i));
    assert.ok(p.shift >= 1 && p.shift <= 25);
    assert.ok(isCaesarSolved(p, p.shift));
    assert.ok(isCaesarSolved(p, p.shift + 26));
    assert.ok(!isCaesarSolved(p, p.shift + 1));
  }
  const p = makeCaesar(createRng('x'));
  assert.ok(!isSolvableCaesar({ ...p, shift: 0, cipher: p.plain }));
  assert.ok(!isSolvableCaesar({ ...p, shift: 26 }));
});

test('substitution: deranged key, recovered letters, and enough left to find', () => {
  for (let i = 0; i < 50; i++) {
    const p = makeSubstitution(createRng('s' + i));
    assert.ok([...p.key].every((c, k) => c !== ALPHABET[k]), 'no letter stays itself');
    const present = new Set(lettersOnly(p.cipher));
    assert.ok(p.givens.length > 0 && present.size - p.givens.length >= 4);
    assert.ok(!isSubstitutionSolved(p, givenGuess(p)));
    const full: Record<string, string> = {};
    for (let k = 0; k < 26; k++) full[p.key[k]] = ALPHABET[k];
    assert.ok(isSubstitutionSolved(p, full));
  }
  const p = makeSubstitution(createRng('bad'));
  assert.ok(!isSolvableSubstitution({ ...p, key: ALPHABET }));
  assert.ok(!isSolvableSubstitution({ ...p, givens: [...new Set(lettersOnly(p.cipher))] }));
});

test('frequency analysis: long intercepts with a clear signal and no recovered letters', () => {
  for (let i = 0; i < 40; i++) {
    const p = makeFrequency(createRng('f' + i));
    assert.equal(p.givens.length, 0);
    assert.ok(lettersOnly(p.plain).length >= 110);
    assert.ok(hasFrequencySignal(p.plain));
  }
  assert.ok(!hasFrequencySignal(PHRASES[0]), 'one phrase is too short to count');
  assert.ok(!hasFrequencySignal('ZZZZ QQQQ '.repeat(20)));
});

test('Vigenère: 3–4 wheels with a non-trivial keyword, solved only by every wheel', () => {
  assert.ok(KEYWORDS.every((k) => k.length >= 3 && k.length <= 4 && !k.includes('A') && new Set(k).size >= 2));
  for (let i = 0; i < 50; i++) {
    const p = makeVigenere(createRng('v' + i));
    const wheels = [...p.keyword].map((c) => ALPHABET.indexOf(c));
    assert.ok(isVigenereSolved(p, wheels));
    assert.ok(!isVigenereSolved(p, wheels.map((w, k) => (k === 0 ? w + 1 : w))));
    assert.ok(!isVigenereSolved(p, wheels.slice(1)));
  }
  const p = makeVigenere(createRng('trivial'));
  assert.ok(!isSolvableVigenere({ ...p, keyword: 'AAA' }));
  assert.ok(!isSolvableVigenere({ ...p, keyword: 'BB' }));
  assert.ok(!isSolvableVigenere({ ...p, keyword: 'BBBB' }));
});

test('hints never give away the whole answer', () => {
  for (const seed of SEEDS.slice(0, 15)) {
    for (const l of LEVELS) {
      const p = campaignPuzzle(seed, l.level);
      const text = hintsFor(p).join(' ');
      if (p.kind === 'caesar') assert.doesNotMatch(text, new RegExp('shift is ' + p.shift + '\\b'));
      if (p.kind === 'vigenere') assert.ok(!text.includes(p.keyword) || p.keyword.length === 1);
      if (p.kind === 'substitution' || p.kind === 'frequency') {
        assert.ok(hintsFor(p).filter((h) => /^[A-Z] stands for [A-Z]\.$/.test(h)).length <= 1);
        assert.ok(!text.includes(p.plain));
      }
    }
  }
});

test('the phrase bank is clean and varied', () => {
  assert.ok(PHRASES.length >= 60);
  assert.equal(new Set(PHRASES).size, PHRASES.length);
  for (const p of PHRASES) assert.match(p, /^[A-Z ,.]+$/);
});
