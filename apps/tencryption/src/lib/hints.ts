/**
 * Free escalating hints. Each one points at the next useful observation and never gives away the
 * whole answer: the last hint for a puzzle still leaves part of it to work out.
 */
import { ALPHABET, ENGLISH_ORDER, lettersByFrequency, lettersOnly } from './cipher.ts';
import type { DeceptionPuzzle, ExchangePuzzle, FinalePuzzle, HashPuzzle, XorPuzzle } from './missions.ts';
import type { BreakingPuzzle, CaesarPuzzle, Puzzle, SubstitutionPuzzle, TranspositionPuzzle, VigenerePuzzle } from './puzzles.ts';
import { padLetters } from './transposition.ts';

function words(text: string): string[] {
  return text.split(/[^A-Z]+/).filter(Boolean);
}

/** The shortest word in the cipher text that has 2 or 3 letters, or the shortest word. */
function shortWord(cipher: string): string {
  const all = words(cipher);
  return all.find((w) => w.length === 3) ?? all.find((w) => w.length === 2) ?? [...all].sort((a, b) => a.length - b.length)[0] ?? '';
}

/** The most repeated 3-letter cipher word, if any appears twice. */
function repeatedTriple(cipher: string): string | null {
  const counts = new Map<string, number>();
  for (const w of words(cipher)) if (w.length === 3) counts.set(w, (counts.get(w) ?? 0) + 1);
  let best: string | null = null;
  for (const [w, n] of counts) if (n >= 2 && (best === null || n > (counts.get(best) ?? 0))) best = w;
  return best;
}

function caesarHints(p: CaesarPuzzle): string[] {
  const low = Math.max(1, Math.min(p.shift - 3, 20));
  return [
    'Every letter moved the same number of steps along the alphabet.',
    'Look at the short word ' + shortWord(p.cipher) + '. Common short words like THE, AND or TO are good guesses.',
    'The shift is between ' + low + ' and ' + (low + 5) + '.',
  ];
}

/** One plain letter for a cipher letter the player doesn't have yet, picked from the middle of the frequency list. */
function revealOne(p: SubstitutionPuzzle, skip: number): string | null {
  const order = lettersByFrequency(p.cipher).filter((c) => !p.givens.includes(c));
  const c = order[Math.min(order.length - 1, 1 + skip)];
  if (!c) return null;
  return c + ' stands for ' + ALPHABET[p.key.indexOf(c)] + '.';
}

function substitutionHints(p: SubstitutionPuzzle): string[] {
  const longest = [...words(p.cipher)].sort((a, b) => b.length - a.length)[0] ?? '';
  const out = [
    'Each cipher letter always stands for the same real letter, everywhere it appears.',
    'Fill in short words first. Try the pattern of ' + shortWord(p.cipher) + ' against THE, AND or FOR.',
    'Look at ' + longest + '. Its known letters and its length narrow it to one word.',
  ];
  const reveal = revealOne(p, 0);
  if (reveal) out.push(reveal);
  return out;
}

function frequencyHints(p: SubstitutionPuzzle): string[] {
  const top = lettersByFrequency(p.cipher)[0];
  const triple = repeatedTriple(p.cipher);
  const out = [
    'Compare the tallest bars. In English, ' + ENGLISH_ORDER.slice(0, 4).join(', ') + ' are the most common letters.',
    top + ' is the most common letter here. Try it as E or T.',
  ];
  if (triple) out.push(triple + ' shows up more than once. THE is the most common 3-letter word.');
  out.push('After E and T, look for A, O, I and N among the next tallest bars.');
  const reveal = revealOne(p, 2);
  if (reveal) out.push(reveal);
  return out;
}

function vigenereHints(p: VigenerePuzzle): string[] {
  const n = p.keyword.length;
  return [
    'Each wheel turns only its own letters: every ' + n + 'th letter shares a wheel.',
    'Each wheel on its own is a shift wheel. Tune one at a time and watch its letters.',
    'Short words help: a letter that becomes a real word in several places is likely right.',
    'Wheel 1 is set to ' + p.keyword[0] + '.',
  ];
}

function breakingHints(p: BreakingPuzzle): string[] {
  return [
    'The key repeats. Open the Toolbox and check Key length.',
    'A tall bar means the letters split well into that many wheels. Multiples of the right length stand tall too, so pick the smallest.',
    'Repeated runs of letters tend to sit a multiple of the key length apart.',
    'Set that many wheels, then tune each one like a shift wheel. Short words like THE help.',
    'Wheel 1 is set to ' + p.keyword[0] + '.',
  ];
}

function transpositionHints(p: TranspositionPuzzle): string[] {
  const n = lettersOnly(p.cipher).length;
  return [
    'No letter was swapped, only moved. The Frequency tool looks like plain English.',
    'There are ' + n + ' letters. The right column count fills the grid evenly.',
    'Swap columns until pairs like TH, HE and IN line up across the rows.',
    'X fills the end of the last row.',
    'The message starts with ' + padLetters(p.plain, p.order.length)[0] + '.',
  ];
}

function deskHints(): string[] {
  return [
    'Check each envelope against the station rules, one rule at a time.',
    'Look closely at each sender and channel. One character can be off.',
    'Tap Check seal on each envelope. A seal that doesn’t match means the body changed.',
    'Anyone can work out this seal, so a match isn’t proof. Read what each one asks for.',
  ];
}

function deceptionHints(p: DeceptionPuzzle, stage: number): string[] {
  if (stage === 0) return deskHints();
  const low = Math.max(1, Math.min(p.shift - 3, 20));
  return [
    'The genuine message is a shift cipher. Ignore any key written on the other envelopes.',
    'Short words like THE or TO give the shift away.',
    'The shift is between ' + low + ' and ' + (low + 5) + '.',
  ];
}

function xorHints(p: XorPuzzle, stage: number): string[] {
  if (stage === 0) {
    return [
      'XOR compares bits: 1 where the two bits differ, 0 where they match.',
      'Tap each byte to apply the pad to it.',
      'XOR with the same pad twice gets you back where you started.',
    ];
  }
  return [
    'Both messages used the same pad, so it cancels out: C1 ⊕ C2 = P1 ⊕ P2.',
    'Slide the crib along. Wrong spots give junk (·); the right spot reads like words.',
    'Message 1 has ' + p.crib + ' with a space on each side.',
    'The crib starts in the ' + (p.cribAt < p.c1.length / 2 ? 'first' : 'second') + ' half of the message.',
  ];
}

function exchangeHints(p: ExchangePuzzle, stage: number): string[] {
  if (stage === 0) {
    return [
      'Multiply by Bob’s public number once for each step of your secret.',
      'Your secret is ' + p.a + ', so you need ' + p.a + ' multiplications.',
      'Both sides land on the same number, and it never crossed the wire.',
    ];
  }
  if (stage === 1) {
    return [
      'Eve sees g, p, and both public numbers. She just tries every exponent.',
      'Slide until g to that power matches Alice’s public number, ' + p.A + '.',
      'Alice’s secret is less than 10.',
    ];
  }
  return [
    'Compare each key’s fingerprint with the one Bob read to you.',
    'A key that doesn’t match came from someone else.',
  ];
}

function finaleHints(p: FinalePuzzle, stage: number, step: number): string[] {
  if (stage === 0) return deskHints();
  if (stage === 1 && step === 0) {
    return [
      'Outer layer first: the letters were moved, not swapped.',
      'There are ' + p.cipher.length + ' letters. Try column counts that divide that evenly.',
      'Swap columns until the Frequency tool and the rows look tidy. The text still won’t read: there is a second layer.',
      'The grid has ' + p.order.length + ' columns.',
    ];
  }
  if (stage === 1) {
    return [
      'Inner layer: three wheels, each its own shift.',
      'Tune one wheel at a time and watch its letters.',
      'Wheel 1 is set to ' + p.keyword[0] + '.',
    ];
  }
  return [
    'The genuine envelope gave you Bob’s fingerprint.',
    'Accept the key whose fingerprint matches, then multiply it out with your secret.',
  ];
}

function hashHints(p: HashPuzzle, stage: number): string[] {
  if (stage === 0) {
    return [
      'Hash each copy and compare it with the trusted digest.',
      'One changed letter changes the whole digest.',
    ];
  }
  return [
    'Change one letter, then watch which seal letter moves.',
    'The first seal letter adds letters 1 and 3. The second adds letters 2 and 4.',
    'Raise one letter and lower its partner by the same amount.',
    'Try changing ' + p.word[0] + ' and ' + p.word[2] + '.',
  ];
}

function stegoHints(): string[] {
  return [
    'The memo reads normally. The message is in how it’s written.',
    'Use the Inspector lens. Try each setting.',
    'Some letters sit a hair farther from their neighbors.',
    'Read the marked letters in order.',
  ];
}

/**
 * Hints for a puzzle. Multi-step files pass the step they're on (and the finale its layer), so the
 * hints match what's on screen.
 */
export function hintsFor(p: Puzzle, stage = 0, step = 0): string[] {
  switch (p.kind) {
    case 'caesar':
      return caesarHints(p);
    case 'substitution':
      return substitutionHints(p);
    case 'frequency':
      return frequencyHints(p);
    case 'vigenere':
      return vigenereHints(p);
    case 'breaking':
      return breakingHints(p);
    case 'transposition':
      return transpositionHints(p);
    case 'deception':
      return deceptionHints(p, stage);
    case 'xor':
      return xorHints(p, stage);
    case 'exchange':
      return exchangeHints(p, stage);
    case 'finale':
      return finaleHints(p, stage, step);
    case 'hashing':
      return hashHints(p, stage);
    case 'stego':
      return stegoHints();
  }
}
