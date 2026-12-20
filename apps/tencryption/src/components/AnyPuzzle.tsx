import type { Puzzle } from '../lib/puzzles';
import { DeceptionView } from './DeceptionView';
import { ExchangeView } from './ExchangeView';
import { FinaleView } from './FinaleView';
import { HashView } from './HashView';
import { PuzzleView, type PuzzleViewProps } from './PuzzleView';
import { StegoView } from './StegoView';
import { XorView } from './XorView';

/** Picks the right screen for a puzzle. Give it a new key when the puzzle changes. */
export function AnyPuzzle(props: PuzzleViewProps<Puzzle>) {
  const { puzzle } = props;
  switch (puzzle.kind) {
    case 'deception':
      return <DeceptionView {...props} puzzle={puzzle} />;
    case 'xor':
      return <XorView {...props} puzzle={puzzle} />;
    case 'exchange':
      return <ExchangeView {...props} puzzle={puzzle} />;
    case 'finale':
      return <FinaleView {...props} puzzle={puzzle} />;
    case 'hashing':
      return <HashView {...props} puzzle={puzzle} />;
    case 'stego':
      return <StegoView {...props} puzzle={puzzle} />;
    default:
      return <PuzzleView {...props} puzzle={puzzle} />;
  }
}
