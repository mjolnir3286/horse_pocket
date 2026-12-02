/**
 * ISBN checks for the add card. Pure TypeScript, so `node --test` can run it.
 * Hyphens and spaces are ignored, and ISBN-10 may end in X (or x). A valid ISBN is returned in its
 * compact form (digits, plus a final X for ISBN-10), which is how Loft stores and looks it up.
 */

export type IsbnCheck =
  /** Nothing typed. */
  | { status: 'empty' }
  /** Still typing: only digits (and separators) so far, shorter than 13. Not an error yet. */
  | { status: 'partial' }
  /** Wrong characters, wrong length, or a failed check digit. */
  | { status: 'invalid' }
  | { status: 'valid'; isbn: string; kind: 10 | 13 };

/** Strips hyphens and spaces, and upper-cases a trailing x. */
export function compactIsbn(input: string): string {
  return input.replace(/[\s-]/g, '').toUpperCase();
}

/** ISBN-10: weights 10 down to 1, sum divisible by 11. X (10) is allowed only as the check digit. */
export function isValidIsbn10(s: string): boolean {
  if (!/^\d{9}[\dX]$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const d = s[i] === 'X' ? 10 : Number(s[i]);
    sum += d * (10 - i);
  }
  return sum % 11 === 0;
}

/** ISBN-13: weights alternate 1 and 3, sum divisible by 10. Must start with 978 or 979. */
export function isValidIsbn13(s: string): boolean {
  if (!/^97[89]\d{10}$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 13; i++) sum += Number(s[i]) * (i % 2 === 0 ? 1 : 3);
  return sum % 10 === 0;
}

/**
 * Checks what was typed. A 10-character entry that passes the ISBN-10 check is valid even though the
 * person might keep typing toward 13 digits; the card waits for a pause or blur before looking it up.
 */
export function checkIsbn(input: string): IsbnCheck {
  const s = compactIsbn(input);
  if (!s) return { status: 'empty' };
  if (s.length > 13 || /[^\dX]/.test(s) || (s.includes('X') && !(s.length === 10 && s.indexOf('X') === 9))) {
    return { status: 'invalid' };
  }
  if (s.length === 10 && isValidIsbn10(s)) return { status: 'valid', isbn: s, kind: 10 };
  if (s.length === 13) return isValidIsbn13(s) ? { status: 'valid', isbn: s, kind: 13 } : { status: 'invalid' };
  if (s.length < 13 && /^\d+$/.test(s)) return { status: 'partial' };
  return { status: 'invalid' };
}
