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
  breaking: {
    kind: 'breaking',
    title: 'Breaking Vigenère',
    paragraphs: [
      'You found the key length with no hint, then broke each wheel on its own.',
      'Vigenère was once called le chiffre indéchiffrable, “the indecipherable cipher.” It isn’t. Because the key repeats, letters a key length apart share a shift.',
      'Repeated runs of letters sit at distances that are multiples of the key length (Kasiski’s method, 1863). The index of coincidence, a measure William Friedman introduced in the 1920s, jumps when the text is split into the right number of streams. After that, each stream is just a Caesar shift.',
    ],
  },
  transposition: {
    kind: 'transposition',
    title: 'Transposition',
    paragraphs: [
      'You rearranged columns until the letters fell back into order. Nothing was swapped for another letter, only moved, which is why the letter counts looked like plain English.',
      'Claude Shannon named two jobs a cipher has to do: confusion, which hides how the key shapes the ciphertext, and diffusion, which spreads the message’s patterns across the whole ciphertext. Swapping letters gives a little confusion; moving them gives a little diffusion.',
      'Alone, either one is weak. A grid has few shapes to try, and pairs like TH line up when it’s right. Modern ciphers mix both, many rounds over, under a secret key.',
    ],
  },
  deception: {
    kind: 'deception',
    title: 'Deception',
    paragraphs: [
      'You checked who sent each message, how it arrived, and what it asked for before you trusted it.',
      'Strong math doesn’t help if you trust a forged sender, spoofed details or a planted key. Attackers often skip the cipher and go after people instead: phishing, fake urgency, requests for keys.',
      'This seal is a toy anyone can recompute, so a match only showed the body wasn’t changed after sealing, not who sealed it. Real systems use message authentication codes or digital signatures, which need a secret key to make.',
    ],
  },
  xor: {
    kind: 'xor',
    title: 'XOR and one-time pads',
    paragraphs: [
      'XOR flips each bit where the pad has a 1. Doing it again with the same pad flips them back, so one step both encrypts and decrypts.',
      'A true one-time pad can’t be broken, even in theory, if the pad is truly random, at least as long as the message, kept secret, and never reused. Then every message of that length is equally likely.',
      'This one fell only because a rule was broken: the same pad was used twice. XOR the two ciphertexts and the pad cancels out, leaving the two messages mixed together, which a guessed word (a crib) unpicks. The Venona project read Soviet messages for this reason.',
      'The pads here come from the game’s seeded generator, which is repeatable on purpose. A real pad needs a secure random source.',
    ],
  },
  exchange: {
    kind: 'exchange',
    title: 'Key exchange',
    paragraphs: [
      'You and Bob each kept a secret number, sent only g raised to it, and landed on the same shared number. It never crossed the wire.',
      'This is Diffie–Hellman key exchange (1976). Its safety rests on huge numbers: with a prime this small, Eve tried every exponent in moments. Real exchanges use numbers hundreds of digits long, or elliptic curves, where trying them all is out of reach.',
      'It also needs authentication. Without it, a middleperson can swap in their own public key and read everything in between. Checking the fingerprint stopped that. You didn’t break real public-key crypto: you saw why it needs big numbers and verified keys.',
    ],
  },
  finale: {
    kind: 'finale',
    title: 'The full machine',
    paragraphs: [
      'You rejected the bad envelopes, peeled two layers off the message, and set up a key with a fingerprint you checked.',
      'Stacking weak ciphers doesn’t make them strong: each layer fell to the same tricks as before. Real security comes from well-studied ciphers, authenticated keys, and people who check before they trust.',
    ],
  },
  hashing: {
    kind: 'hashing',
    title: 'Hashing',
    paragraphs: [
      'A hash turns any message into a short digest of fixed size. Change one letter and the digest changes, which is how you caught the altered copy.',
      'Hashing is not encryption: there’s no key and nothing to decrypt. Many messages share each digest, so a digest can’t be turned back into its message. The toy seal had only 676 values, so a collision was a few taps away. Real hashes like SHA-256 have 2²⁵⁶ possible digests, so finding a collision is out of reach.',
      'A bare hash doesn’t prove who sent a message: whoever changes it can just recompute the hash. A MAC or digital signature adds a secret key for that.',
    ],
  },
  stego: {
    kind: 'stego',
    title: 'Steganography',
    paragraphs: [
      'The memo read normally. The real message hid in tiny spacing marks, plain to see once you knew where to look.',
      'Hiding a message is not encrypting it. Once someone knows the trick, it reads straight off. Relying on a secret method instead of a secret key is called security by obscurity, and it fails as soon as the method gets out.',
    ],
  },
};

/** A notebook note that shows once the first file is cracked. */
export const SEED_NOTE = {
  title: 'Run seeds',
  text: 'A run seed makes the same puzzles every time, which is great for sharing a game with a friend. Real keys need the opposite: randomness nobody can predict, from a secure source.',
};
