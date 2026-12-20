/**
 * "What you just did" explainers and the Field Notebook. Plain words, accurate history,
 * and always optional: nothing here blocks the next file.
 */
import type { CipherKind } from './puzzles.ts';

export interface Explainer {
  kind: CipherKind;
  title: string;
  paragraphs: string[];
}

export const EXPLAINERS: Readonly<Record<CipherKind, Explainer>> = {
  caesar: {
    kind: 'caesar',
    title: 'Caesar cipher',
    paragraphs: [
      'You undid a shift: every letter had moved the same number of steps along the alphabet.',
      'This is the Caesar cipher. Julius Caesar is said to have used a shift of 3.',
      'There are only 25 useful shifts, so anyone can try them all in a minute. It is a special case of a substitution cipher, where the scrambled alphabet is just the normal one slid along. It is not secure.',
    ],
  },
  substitution: {
    kind: 'substitution',
    title: 'Substitution cipher',
    paragraphs: [
      'You undid a scrambled alphabet: each letter was always swapped for the same other letter.',
      'There are 26! keys, about 4 × 10²⁶, far too many to try one by one. You didn’t need to: a few known letters and the shapes of words gave the rest away.',
      'A huge number of possible keys does not make a cipher secure on its own.',
    ],
  },
  frequency: {
    kind: 'frequency',
    title: 'Frequency analysis',
    paragraphs: [
      'You broke a substitution cipher with no key and no known letters, just by counting.',
      'English uses letters at fairly steady rates: E is about 12–13% of text, T about 9%, A and O about 8%. Swapping letters hides which is which but keeps those rates, so the tallest bars point to the most common letters.',
      'The scholar al-Kindi described this method in the 800s. The longer the message, the more it gives away.',
    ],
  },
  vigenere: {
    kind: 'vigenere',
    title: 'Vigenère cipher',
    paragraphs: [
      'You tuned a repeating key: each wheel set a different shift, so the same letter could come out differently.',
      'Giovan Battista Bellaso described it in 1553; it was later credited to Blaise de Vigenère and called le chiffre indéchiffrable, “the indecipherable cipher.”',
      'It wasn’t. Once you know how long the key is, every Nth letter is just a Caesar shift. Charles Babbage broke it in the 1850s, and Friedrich Kasiski published a method for finding the key length in 1863. Repeating keys leak patterns.',
    ],
  },
};

/** A notebook note that shows once the first file is cracked. */
export const SEED_NOTE = {
  title: 'Run seeds',
  text: 'A run seed makes the same puzzles every time, which is great for sharing a game with a friend. Real keys need the opposite: randomness nobody can predict, from a secure source.',
};
