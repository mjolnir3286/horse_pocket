/** A spot in the cipher message: the letter there and its index in the cipher string. */
export interface CipherSpot {
  letter: string;
  index: number;
}

function isLetter(ch: string): boolean {
  return ch >= 'A' && ch <= 'Z';
}

/**
 * The next unsolved, unlocked cipher letter in `cipher`, scanning left to right from the
 * character after `afterIndex` and wrapping around to the start of the message.
 * Pass -1 to start at index 0. Returns null when every cipher letter is assigned or locked.
 */
export function nextOpenInMessage(
  cipher: string,
  guess: Readonly<Record<string, string>>,
  locked: ReadonlySet<string>,
  afterIndex: number
): CipherSpot | null {
  const n = cipher.length;
  for (let step = 1; step <= n; step++) {
    const index = (((afterIndex + step) % n) + n) % n;
    const letter = cipher[index];
    if (isLetter(letter) && !locked.has(letter) && !guess[letter]) return { letter, index };
  }
  return null;
}

/** Where a cipher letter first appears in the message, or -1 when it isn't there. */
export function firstOccurrence(cipher: string, letter: string): number {
  return cipher.indexOf(letter);
}
