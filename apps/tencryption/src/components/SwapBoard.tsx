import { Eraser } from 'lucide-react';
import { ALPHABET } from '../lib/cipher';

interface SwapBoardProps {
  /** Cipher letters in the intercept, in the order to show them. */
  letters: readonly string[];
  guess: Readonly<Record<string, string>>;
  locked: ReadonlySet<string>;
  selected: string | null;
  onSelect: (cipherLetter: string) => void;
  onAssign: (plainLetter: string | null) => void;
  /** Whether the player has entered any letters beyond the recovered ones. */
  hasEntered: boolean;
  /** Clears every letter the player entered, keeping the recovered ones. */
  onClearAll: () => void;
}

/**
 * The swap board: tap a cipher tile, then tap the letter it stands for. A letter already used
 * moves to the new tile. Recovered letters are locked.
 */
export function SwapBoard({ letters, guess, locked, selected, onSelect, onAssign, hasEntered, onClearAll }: SwapBoardProps) {
  const used = new Set(Object.values(guess));
  const lockedPlain = new Set([...locked].map((c) => guess[c]).filter(Boolean));
  const canAssign = selected !== null && !locked.has(selected);
  return (
    <div className="swap-board">
      <div className="swap-tiles" role="group" aria-label="Cipher letters">
        {letters.map((c) => {
          const isLocked = locked.has(c);
          return (
            <button
              key={c}
              type="button"
              className={'swap-tile' + (selected === c ? ' is-selected' : '') + (isLocked ? ' is-locked' : '') + (guess[c] ? ' is-filled' : '')}
              aria-pressed={selected === c}
              aria-label={c + (guess[c] ? ' reads as ' + guess[c] : ' unknown') + (isLocked ? ', recovered' : '')}
              onClick={() => onSelect(c)}
            >
              <span className="swap-cipher">{c}</span>
              <span className="swap-plain">{guess[c] ?? '·'}</span>
            </button>
          );
        })}
      </div>
      {/* Pinned to the bottom of the screen (CSS) so the letters stay in reach while scrolling. */}
      <div className="swap-keys" role="group" aria-label={selected ? 'What ' + selected + ' stands for' : 'Pick a cipher letter first'}>
        <div className="swap-keys-head">
          <span className="swap-keys-spacer" aria-hidden="true" />
          <p className="swap-keys-status" aria-live="polite">
            {selected ? (
              <>
                Assigning: <strong>{selected}</strong>
                {guess[selected] ? ' → ' + guess[selected] : ''}
                {locked.has(selected) ? ' (recovered)' : ''}
              </>
            ) : (
              'Tap a letter above'
            )}
          </p>
          <button type="button" className="swap-clear-all" disabled={!hasEntered} onClick={onClearAll}>
            <Eraser size={13} aria-hidden="true" /> Clear all
          </button>
        </div>
        <div className="swap-keys-grid">
        {[...ALPHABET].map((p) => (
          <button key={p} type="button" className={'swap-key' + (used.has(p) ? ' is-used' : '')} disabled={!canAssign || lockedPlain.has(p)} onClick={() => onAssign(p)}>
            {p}
          </button>
        ))}
        <button type="button" className="swap-key swap-clear" disabled={!canAssign || !selected || !guess[selected]} aria-label="Clear letter" onClick={() => onAssign(null)}>
          <Eraser size={16} aria-hidden="true" />
        </button>
        </div>
      </div>
    </div>
  );
}
