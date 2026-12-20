import { ENGLISH_FREQUENCY, ENGLISH_ORDER, letterCounts, lettersByFrequency, lettersOnly } from '../lib/cipher';

interface LetterCounterProps {
  cipher: string;
  guess: Readonly<Record<string, string>>;
  selected: string | null;
  /** Tap a bar to pick that letter. Leave it out to show the bars read-only. */
  onSelect?: (cipherLetter: string) => void;
}

/**
 * The letter counter: the intercept's letters as bars, tallest first, over a row of English
 * letters in their usual order of frequency. Tap a bar to pick that letter on the board,
 * or read the bars only when no `onSelect` is given.
 */
export function LetterCounter({ cipher, guess, selected, onSelect }: LetterCounterProps) {
  const counts = letterCounts(cipher);
  const total = lettersOnly(cipher).length || 1;
  const order = lettersByFrequency(cipher);
  const max = Math.max(...order.map((c) => (counts[c] / total) * 100), ENGLISH_FREQUENCY.E);
  return (
    <div className={'counter' + (onSelect ? '' : ' is-readonly')}>
      <div className="counter-row" role={onSelect ? 'group' : 'img'} aria-label="Intercept letters, most common first">
        {order.map((c) => {
          const pct = (counts[c] / total) * 100;
          const body = (
            <>
              <span className="bar-fill" style={{ height: Math.max(4, (pct / max) * 100) + '%' }} />
              <span className="bar-letter">{c}</span>
              <span className="bar-guess">{guess[c] ?? ''}</span>
            </>
          );
          if (!onSelect) {
            return (
              <span className="bar" key={c} title={c + ': ' + counts[c]}>
                {body}
              </span>
            );
          }
          return (
            <button
              type="button"
              key={c}
              className={'bar' + (selected === c ? ' is-selected' : '')}
              aria-label={c + ': ' + counts[c] + ' times' + (guess[c] ? ', reads as ' + guess[c] : '')}
              onClick={() => onSelect(c)}
            >
              {body}
            </button>
          );
        })}
      </div>
      <div className="counter-row is-english" aria-label="English letters, most common first">
        {ENGLISH_ORDER.slice(0, order.length).map((c) => (
          <span className="bar" key={c}>
            <span className="bar-fill" style={{ height: Math.max(4, (ENGLISH_FREQUENCY[c] / max) * 100) + '%' }} />
            <span className="bar-letter">{c}</span>
          </span>
        ))}
      </div>
      <div className="counter-legend small muted">
        <span>
          <i className="legend-swatch is-intercept" /> Intercept
        </span>
        <span>
          <i className="legend-swatch is-english" /> English
        </span>
      </div>
    </div>
  );
}
