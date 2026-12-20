import type { CipherKind, Puzzle } from '../lib/puzzles';

/** Short in-world briefs for each campaign file. No lecture: the tool is the lesson. */
export function campaignBrief(level: number, puzzle: Puzzle): string {
  switch (level) {
    case 1:
      return 'Intercepted from a courier. Every letter looks pushed along the alphabet. Turn the wheel until it reads.';
    case 2:
      return 'Their clerk swapped letters using a scrambled alphabet. We recovered a few. Fill in the rest.';
    case 3:
      return 'Same trick, no letters recovered. Count them.';
    case 4:
      return 'A new machine with ' + (puzzle.kind === 'vigenere' ? puzzle.keyword.length : 3) + ' wheels. Each wheel turns its own letters. Tune them all.';
    case 5:
      return 'The wheel machine again, but nobody knows how many wheels. Find the key length, then tune them.';
    case 6:
      return 'Every letter is here, just out of order. Rebuild the grid.';
    case 7:
      return 'Three envelopes on the desk. Only one is really from our station. Sort them, then read it.';
    case 8:
      return 'A pad turns letters into bytes. Then their clerk got lazy and used the same pad twice.';
    case 9:
      return 'Set up a shared key with Bob over an open line while Eve listens. Then think like Eve.';
    default:
      return 'One last mission. Sort the envelopes, peel back both layers, and send a reply only Bob can read.';
  }
}

export function dailyBrief(kind: CipherKind, puzzle: Puzzle): string {
  switch (kind) {
    case 'caesar':
      return 'Shifted letters. Turn the wheel.';
    case 'substitution':
      return 'Swapped letters, a few recovered.';
    case 'frequency':
      return 'Swapped letters, none recovered. Count them.';
    case 'vigenere':
      return (puzzle.kind === 'vigenere' ? puzzle.keyword.length : 3) + ' wheels. Tune each one.';
    case 'breaking':
      return 'Wheels, number unknown. Find the key length.';
    case 'transposition':
      return 'Letters out of order. Rebuild the grid.';
    case 'hashing':
      return 'Spot the altered copy, then fool the toy seal.';
    case 'stego':
      return 'A plain memo with a word hidden in it.';
    default:
      return '';
  }
}

/** Briefs for the bonus files. */
export function bonusBrief(kind: CipherKind): string {
  return kind === 'hashing'
    ? 'HQ published a digest of its orders. Find the copy someone changed, then see how far a weak seal can be fooled.'
    : 'A dull memo from a contact. They never send dull memos. Find what’s hidden in it.';
}
