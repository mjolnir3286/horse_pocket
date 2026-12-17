/**
 * Turns Whisper's tokens into note text (#154). Pure, so `node --test` can run it.
 */
import { UNCLEAR_BELOW, UNCLEAR_MARKER } from '../config/speech.ts';

/** One decoded token: its text (a leading space starts a new word) and the model's probability for it. */
export interface TokenPiece {
  text: string;
  prob: number;
}

export interface Word {
  text: string;
  /** Geometric mean of the word's token probabilities. */
  confidence: number;
}

/** Groups token pieces into words. A piece that starts with a space starts a new word. */
export function toWords(pieces: readonly TokenPiece[]): Word[] {
  const words: { text: string; logSum: number; count: number }[] = [];
  for (const piece of pieces) {
    if (!piece.text) continue;
    const startsWord = /^\s/.test(piece.text) || words.length === 0;
    const logProb = Math.log(Math.max(1e-9, Math.min(1, piece.prob)));
    if (startsWord) words.push({ text: piece.text.trim(), logSum: logProb, count: 1 });
    else {
      const last = words[words.length - 1];
      last.text += piece.text;
      last.logSum += logProb;
      last.count += 1;
    }
  }
  return words.filter((w) => w.text !== '').map((w) => ({ text: w.text, confidence: Math.exp(w.logSum / w.count) }));
}

/** Whisper's notes about sound that isn't speech, such as [BLANK_AUDIO] or (music). Silence adds nothing. */
const NON_SPEECH = /^[[(][^\])]*[\])]$/;

/**
 * Joins words into text, with one `<unclear>` marker for each run of words the model wasn't confident about.
 * Non-speech notes like [BLANK_AUDIO] are dropped.
 */
export function wordsToText(words: readonly Word[], threshold = UNCLEAR_BELOW): string {
  const out: string[] = [];
  let unclear = false;
  for (const word of words) {
    if (NON_SPEECH.test(word.text)) continue;
    if (word.confidence < threshold) {
      if (!unclear) out.push(UNCLEAR_MARKER);
      unclear = true;
    } else {
      out.push(word.text);
      unclear = false;
    }
  }
  return out.join(' ').replace(/\[[^\]]*\]|\((?:music|applause|laughter|silence|noise|inaudible)[^)]*\)/gi, '').replace(/\s+/g, ' ').trim();
}

const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');

/**
 * Words at the start of a chunk that repeat the end of the previous chunk (from the overlap) are trimmed.
 * Finds the longest run, up to maxWords, where the previous text ends the way the new text begins.
 */
export function trimRepeat(previous: string, next: string, maxWords = 8): string {
  const prev = previous.split(/\s+/).filter(Boolean).map(norm);
  const words = next.split(/\s+/).filter(Boolean);
  const head = words.map(norm);
  for (let k = Math.min(maxWords, prev.length, head.length); k > 0; k--) {
    const tail = prev.slice(prev.length - k);
    if (tail.every((w, i) => w !== '' && w === head[i])) return words.slice(k).join(' ');
  }
  return next;
}

/** Adds a chunk's text to a note, on the same line with a space (a new note starts with the text alone). */
export function appendText(note: string, addition: string): string {
  let add = addition.trim();
  // One marker for a run of unclear words, also across chunks.
  if (note.trimEnd().endsWith(UNCLEAR_MARKER) && add.startsWith(UNCLEAR_MARKER)) add = add.slice(UNCLEAR_MARKER.length).trim();
  if (!add) return note;
  if (!note) return add;
  return /\s$/.test(note) ? note + add : `${note} ${add}`;
}
