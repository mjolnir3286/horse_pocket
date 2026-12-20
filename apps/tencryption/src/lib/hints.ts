/**
 * Free escalating hints. Each one points at the next useful observation and never gives away the
 * whole answer: the last hint for a puzzle still leaves part of it to work out.
 */
import { ALPHABET, ENGLISH_ORDER, lettersByFrequency } from './cipher.ts';
import type { CaesarPuzzle, Puzzle, SubstitutionPuzzle, VigenerePuzzle } from './puzzles.ts';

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

export function hintsFor(p: Puzzle): string[] {
  switch (p.kind) {
    case 'caesar':
      return caesarHints(p);
    case 'substitution':
      return substitutionHints(p);
    case 'frequency':
      return frequencyHints(p);
    case 'vigenere':
      return vigenereHints(p);
  }
}
