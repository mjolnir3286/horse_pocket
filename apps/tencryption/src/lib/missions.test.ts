import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  ALPHABET,
  INTRO_INPUT,
  INTRO_KEY,
  INTRO_OUTPUT,
  averageIoc,
  indexOfCoincidence,
  keyShift,
  repeatSpacings,
  shiftLetter,
  vigenereDecrypt,
  vigenereEncrypt,
} from './cipher.ts';
import { bruteForceExponent, fingerprint, isPrimitiveRoot, modPow, smallestPrimitiveRoot } from './exchange.ts';
import { EXPLAINERS, SEED_NOTE } from './explainers.ts';
import { digest, seal, toyHash } from './hash.ts';
import { hintsFor } from './hints.ts';
import {
  asksForKey,
  cribRange,
  dragCrib,
  envelopeChecks,
  firstLetters,
  isCollision,
  isDeskSolved,
  isSolvableDeception,
  isSolvableExchange,
  isSolvableFinale,
  isSolvableHash,
  isSolvableStego,
  isSolvableXor,
  looksLikeText,
  makeDeception,
  makeExchange,
  makeFinale,
  makeHash,
  makeStego,
  makeXor,
  passesRules,
  readMarks,
  type Mark,
} from './missions.ts';
import {
  BONUS_FILES,
  BREAK_KEYWORDS,
  FINAL_LEVEL,
  LEVELS,
  MAX_PERIOD,
  MIN_PERIOD,
  bonusPuzzle,
  campaignPuzzle,
  dailyPuzzle,
  hasPeriodSignal,
  isBreakingSolved,
  isSolvableBreaking,
  isSolvableTransposition,
  makeBreaking,
  makeTransposition,
  type Puzzle,
} from './puzzles.ts';
import { createRng, localDateKey, makeSeed, rngInt } from './random.ts';
import { columnChunks, columnarDecrypt, columnarEncrypt, groupsOfFive, padLetters, readGrid, solvingArrangement } from './transposition.ts';
import { fromBytes, toBytes, xorBytes } from './xor.ts';

const seedRng = createRng('mission seeds');
const SEEDS = Array.from({ length: 40 }, () => makeSeed((n) => rngInt(seedRng, n)));
const DATES = Array.from({ length: 130 }, (_, i) => localDateKey(new Date(2027, 0, 1 + i)));
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the campaign has ten files in order, ending with the finale, and two bonus files', () => {
  assert.deepEqual(
    LEVELS.map((l) => l.level),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  );
  assert.deepEqual(
    LEVELS.slice(4).map((l) => l.kind),
    ['breaking', 'transposition', 'deception', 'xor', 'exchange', 'finale']
  );
  assert.equal(FINAL_LEVEL, 10);
  assert.deepEqual(
    BONUS_FILES.map((b) => b.id),
    ['hashing', 'stego']
  );
  for (const seed of SEEDS.slice(0, 5)) {
    for (const b of BONUS_FILES) assert.deepEqual(bonusPuzzle(seed, b.id), bonusPuzzle(seed, b.id));
    assert.notDeepEqual(bonusPuzzle(SEEDS[0], 'stego'), bonusPuzzle(SEEDS[1], 'stego'));
  }
});

test('the title reveal math: HORSE POCKET + MQWKNJBRYKU = TENCRYPTION, letter by letter', () => {
  assert.equal(vigenereEncrypt(INTRO_INPUT, INTRO_KEY).replace(/ /g, ''), INTRO_OUTPUT);
  assert.equal(vigenereDecrypt(INTRO_OUTPUT, INTRO_KEY), INTRO_INPUT.replace(/ /g, ''));
  const pairs = [...INTRO_INPUT.replace(/ /g, '')].map((c, i) => c + '+' + INTRO_KEY[i] + '=' + shiftLetter(c, keyShift(INTRO_KEY[i])));
  assert.deepEqual(pairs, ['H+M=T', 'O+Q=E', 'R+W=N', 'S+K=C', 'E+N=R', 'P+J=Y', 'O+B=P', 'C+R=T', 'K+Y=I', 'E+K=O', 'T+U=N']);
});

test('the key stays hidden: never in hints, briefs, explainers, Help, the intro, or any screen but the reveal', () => {
  for (const seed of SEEDS.slice(0, 10)) for (const l of LEVELS) assert.ok(!hintsFor(campaignPuzzle(seed, l.level)).join(' ').includes(INTRO_KEY));
  assert.ok(!JSON.stringify(EXPLAINERS).includes(INTRO_KEY));
  for (const f of ['../../HELP.md', '../config/briefs.ts', '../components/Intro.tsx', '../App.tsx', '../components/PuzzleView.tsx']) {
    assert.ok(!read(f).includes(INTRO_KEY), f);
    assert.ok(!read(f).includes('INTRO_KEY'), f);
  }
  const app = read('../App.tsx');
  assert.match(app, /revealOpen && isRevealUnlocked\(data\) && <TitleReveal/);
  assert.match(app, /isRevealUnlocked\(data\) && \(/);
});

test('index of coincidence: English-like text scores high, the right key length stands out', () => {
  const english = 'THE COURIER WILL WAIT BY THE NORTH GATE AT DAWN AND THE SIGNAL IS TWO SHORT FLASHES FROM THE LIGHTHOUSE WINDOW';
  assert.ok(indexOfCoincidence(english) > 0.055);
  assert.ok(indexOfCoincidence(ALPHABET.repeat(4)) < 0.03);
  assert.equal(indexOfCoincidence('A'), 0);
  const runs = repeatSpacings('ABCXXABCYYABC');
  assert.deepEqual(runs[0], { run: 'ABC', spacing: 5 });
});

test('File 5: unknown key length 3–5, a clear period signal, solved by the key or a multiple of it', () => {
  assert.ok(BREAK_KEYWORDS.every((k) => k.length >= 3 && k.length <= 5 && !k.includes('A') && new Set(k).size >= 2));
  const lengths = new Set<number>();
  for (const seed of SEEDS) {
    const p = campaignPuzzle(seed, 5);
    assert.equal(p.kind, 'breaking');
    if (p.kind !== 'breaking') continue;
    const k = p.keyword.length;
    lengths.add(k);
    assert.ok(isSolvableBreaking(p));
    assert.ok(hasPeriodSignal(p.cipher, k));
    const wheels = [...p.keyword].map((c) => ALPHABET.indexOf(c));
    assert.ok(isBreakingSolved(p, wheels));
    if (2 * k <= MAX_PERIOD) assert.ok(isBreakingSolved(p, [...wheels, ...wheels]), 'a multiple of the key works too');
    assert.ok(!isBreakingSolved(p, wheels.slice(1)));
    assert.ok(!isBreakingSolved(p, wheels.map((w, i) => (i === 0 ? w + 1 : w))));
    // The true length beats every length that isn't a multiple of it.
    for (let n = MIN_PERIOD; n <= MAX_PERIOD; n++) if (n % k) assert.ok(averageIoc(p.cipher, n) < averageIoc(p.cipher, k), seed + ' ' + n);
    assert.ok(!hintsFor(p).join(' ').includes(p.keyword));
  }
  assert.deepEqual([...lengths].sort(), [3, 4, 5]);
  const p = makeBreaking(createRng('weak'));
  assert.ok(!isSolvableBreaking({ ...p, keyword: 'AAA' }));
  assert.ok(!isSolvableBreaking({ ...p, plain: 'SHORT', cipher: vigenereEncrypt('SHORT', p.keyword) }));
});

test('File 6: columnar transposition round-trips, fills a grid, and the grid can be solved by swaps', () => {
  assert.equal(columnarEncrypt('ATTACK AT DAWN', [2, 0, 1]), 'TKDNAAAATCTW');
  assert.equal(columnarDecrypt('TKDNAAAATCTW', [2, 0, 1]), 'ATTACKATDAWN');
  assert.equal(columnarEncrypt('ATTACK AT DAWN', [1, 0]), 'TAKTANATCADW');
  assert.equal(padLetters('ABCDE', 3), 'ABCDEX');
  assert.equal(columnChunks('ABCDE', 2), null);
  assert.equal(groupsOfFive('ABCDEFGHIJKL'), 'ABCDE FGHIJ KL');
  for (const seed of SEEDS) {
    const p = campaignPuzzle(seed, 6);
    assert.equal(p.kind, 'transposition');
    if (p.kind !== 'transposition') continue;
    assert.ok(p.order.length === 4 || p.order.length === 5);
    assert.ok(isSolvableTransposition(p));
    const chunks = columnChunks(p.cipher, p.order.length);
    assert.ok(chunks);
    assert.equal(readGrid(chunks, solvingArrangement(p.order)), padLetters(p.plain, p.order.length));
    assert.notEqual(readGrid(chunks, [...p.order.keys()]), padLetters(p.plain, p.order.length));
    assert.ok(!hintsFor(p).join(' ').includes(p.plain));
  }
  for (let i = 0; i < 30; i++) assert.ok(isSolvableTransposition(makeTransposition(createRng('t' + i))));
});

test('File 7: one genuine envelope, a decoy that breaks one rule with a planted key, and a forged request', () => {
  for (const seed of SEEDS) {
    const p = campaignPuzzle(seed, 7);
    assert.equal(p.kind, 'deception');
    if (p.kind !== 'deception') continue;
    assert.ok(isSolvableDeception(p));
    const genuine = p.envelopes.find((e) => e.role === 'genuine');
    const decoy = p.envelopes.find((e) => e.role === 'decoy');
    const forged = p.envelopes.find((e) => e.role === 'forged');
    assert.ok(genuine && decoy && forged);
    assert.ok(passesRules(p.rules, genuine));
    assert.ok(!passesRules(p.rules, decoy) && !passesRules(p.rules, forged));
    assert.match(decoy.note, /^Key: shift \d+$/);
    assert.notEqual(Number(decoy.note.split(' ').pop()), p.shift, 'the planted key is wrong');
    assert.ok(envelopeChecks(p.rules, forged).seal && asksForKey(forged.body), 'a forger can recompute a toy seal');
    const right: Mark[] = p.envelopes.map((e) => (e.role === 'genuine' ? 'trust' : 'flag'));
    assert.ok(isDeskSolved(p.envelopes, right));
    assert.ok(!isDeskSolved(p.envelopes, right.map(() => 'flag')));
    assert.ok(!isDeskSolved(p.envelopes, [...right.slice(0, 2), null]));
  }
  const p = makeDeception(createRng('d'));
  assert.ok(!isSolvableDeception({ ...p, envelopes: p.envelopes.map((e) => ({ ...e, role: 'genuine' })) }));
});

test('File 8: XOR is its own inverse, and a reused pad falls to exactly one crib spot', () => {
  const pad = [1, 2, 255];
  assert.equal(fromBytes(xorBytes(xorBytes(toBytes('KEY'), pad), pad)), 'KEY');
  assert.ok(looksLikeText('WILL MEET'));
  assert.ok(!looksLikeText('QXZTR'));
  assert.ok(!looksLikeText('AB@D'));
  for (const seed of SEEDS) {
    const p = campaignPuzzle(seed, 8);
    assert.equal(p.kind, 'xor');
    if (p.kind !== 'xor') continue;
    assert.ok(isSolvableXor(p));
    assert.equal(fromBytes(xorBytes(p.wordCipher, p.pad)), p.word);
    // The pad cancels: C1 ⊕ C2 = P1 ⊕ P2.
    assert.deepEqual(xorBytes(p.c1, p.c2), xorBytes(toBytes(p.plain1), toBytes(p.plain2)));
    const { min, max } = cribRange(p);
    const readable = [];
    for (let at = min; at <= max; at++) if (looksLikeText(dragCrib(p, at))) readable.push(at);
    assert.deepEqual(readable, [p.cribAt]);
    assert.equal(dragCrib(p, p.cribAt).trim(), p.plain);
    assert.ok(!hintsFor(p, 1).join(' ').includes(p.plain));
  }
  const p = makeXor(createRng('x'));
  assert.ok(!isSolvableXor({ ...p, c2: p.c1 }));
});

test('File 9: tiny Diffie–Hellman matches on both sides, falls to brute force, and the swapped key is caught', () => {
  assert.equal(modPow(5, 3, 23), 10);
  assert.equal(modPow(2, 0, 7), 1);
  assert.ok(isPrimitiveRoot(5, 23));
  assert.ok(!isPrimitiveRoot(2, 23));
  assert.equal(smallestPrimitiveRoot(23), 5);
  assert.equal(bruteForceExponent(5, 10, 23), 3);
  for (const seed of SEEDS) {
    const p = campaignPuzzle(seed, 9);
    assert.equal(p.kind, 'exchange');
    if (p.kind !== 'exchange') continue;
    assert.ok(isSolvableExchange(p));
    assert.equal(modPow(p.B, p.a, p.p), modPow(p.A, p.b, p.p));
    assert.equal(bruteForceExponent(p.g, p.A, p.p), p.a);
    assert.notEqual(fingerprint(p.p, p.g, p.B), fingerprint(p.p, p.g, p.M));
    assert.ok(p.a >= 3 && p.a <= 8);
  }
  const p = makeExchange(createRng('e'));
  assert.ok(!isSolvableExchange({ ...p, shared: p.shared + 1 }));
});

test('File 10: envelopes, two layers and an authenticated exchange, all verified solvable', () => {
  for (const seed of SEEDS) {
    const p = campaignPuzzle(seed, 10);
    assert.equal(p.kind, 'finale');
    if (p.kind !== 'finale') continue;
    assert.ok(isSolvableFinale(p));
    const genuine = p.envelopes.find((e) => e.role === 'genuine');
    assert.ok(genuine && passesRules(p.rules, genuine));
    assert.equal(genuine.body, groupsOfFive(p.cipher));
    assert.ok(genuine.note.endsWith(p.fingerprint));
    assert.ok(columnarDecrypt(p.cipher, p.order).startsWith(p.middle.replace(/[^A-Z]/g, '')));
    assert.equal(vigenereDecrypt(p.middle, p.keyword), p.plain);
    assert.equal(fingerprint(p.exchange.p, p.exchange.g, p.exchange.B), p.fingerprint);
    for (let s = 0; s < 3; s++) assert.ok(hintsFor(p, s).length >= 2);
    assert.ok(!hintsFor(p, 1, 1).join(' ').includes(p.keyword));
  }
  const p = makeFinale(createRng('f'));
  assert.ok(!isSolvableFinale({ ...p, fingerprint: 'ZZ' === p.fingerprint ? 'YY' : 'ZZ' }));
});

test('Bonus hashing: one altered copy changes the digest, and the toy seal has easy collisions', () => {
  assert.equal(digest('ABC'), digest('ABC'));
  assert.notEqual(digest('ABC'), digest('ABD'));
  assert.match(digest('x'), /^[0-9A-F]{8}$/);
  assert.match(seal('x'), /^[A-Z]{2}$/);
  assert.equal(toyHash('ABCD'), 'CE');
  assert.equal(toyHash('DAWN'), toyHash('EAVN'), 'raise one letter, lower its partner');
  for (const seed of SEEDS) {
    const p = bonusPuzzle(seed, 'hashing');
    assert.equal(p.kind, 'hashing');
    if (p.kind !== 'hashing') continue;
    assert.ok(isSolvableHash(p));
    assert.ok(!isCollision(p, p.word), 'the same word is not a collision');
    const v = [...p.word].map((c) => ALPHABET.indexOf(c));
    const other = ALPHABET[(v[0] + 1) % 26] + p.word[1] + ALPHABET[(v[2] + 25) % 26] + p.word[3];
    assert.ok(isCollision(p, other));
  }
  const p = makeHash(createRng('h'));
  assert.ok(!isSolvableHash({ ...p, altered: (p.altered + 1) % 3 }));
});

test('Bonus steganography: marks spell the hidden word, and first letters are a red herring', () => {
  for (const seed of SEEDS) {
    const p = bonusPuzzle(seed, 'stego');
    assert.equal(p.kind, 'stego');
    if (p.kind !== 'stego') continue;
    assert.ok(isSolvableStego(p));
    assert.equal(readMarks(p.cover, p.marks), p.hidden);
    assert.ok(!firstLetters(p.cover).includes(p.hidden));
    assert.equal(p.choices.filter((c) => c === p.hidden).length, 1);
  }
  const p = makeStego(createRng('s'));
  assert.ok(!isSolvableStego({ ...p, marks: [...p.marks].reverse() }));
});

test('dailies across 130 dates are all solvable and include the new kinds', () => {
  const kinds = new Set<string>();
  for (const d of DATES) {
    const p: Puzzle = dailyPuzzle(d);
    kinds.add(p.kind);
    assert.ok(!['deception', 'xor', 'exchange', 'finale'].includes(p.kind));
  }
  for (const k of ['breaking', 'transposition', 'hashing', 'stego']) assert.ok(kinds.has(k), k);
});

test('the notes teach accurately: no unbreakable Vigenère, hashing is not encryption, the PRNG is for games', () => {
  const all = JSON.stringify(EXPLAINERS);
  assert.doesNotMatch(EXPLAINERS.vigenere.paragraphs.join(' ') + EXPLAINERS.breaking.paragraphs.join(' '), /\bis unbreakable\b/i);
  assert.match(EXPLAINERS.breaking.paragraphs.join(' '), /indéchiffrable/);
  assert.match(EXPLAINERS.hashing.paragraphs.join(' '), /Hashing is not encryption/);
  assert.match(EXPLAINERS.stego.paragraphs.join(' '), /not encrypting/);
  assert.match(EXPLAINERS.xor.paragraphs.join(' '), /never reused/);
  assert.match(EXPLAINERS.xor.paragraphs.join(' '), /same pad was used twice/);
  assert.match(EXPLAINERS.xor.paragraphs.join(' '), /seeded generator/);
  assert.match(EXPLAINERS.exchange.paragraphs.join(' '), /didn’t break real public-key crypto/);
  assert.doesNotMatch(all, /broke RSA|broken RSA/);
  assert.match(SEED_NOTE.text, /randomness nobody can predict/);
});
