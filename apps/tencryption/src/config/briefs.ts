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
    default:
      return 'A new machine with ' + (puzzle.kind === 'vigenere' ? puzzle.keyword.length : 3) + ' wheels. Each wheel turns its own letters. Tune them all.';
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
  }
}
