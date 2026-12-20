import { Fragment, useState } from 'react';
import { ScanSearch } from 'lucide-react';
import { hintsFor } from '../lib/hints';
import { firstLetters, readMarks, type StegoPuzzle } from '../lib/missions';
import { chime, clack, primeSound, tick } from '../lib/sound';
import { DossierHead, Hints, SolvedCard } from './Dossier';
import type { PuzzleViewProps } from './PuzzleView';

type Lens = 'off' | 'spacing' | 'first';

const LENSES: readonly { key: Lens; label: string }[] = [
  { key: 'off', label: 'Off' },
  { key: 'spacing', label: 'Spacing' },
  { key: 'first', label: 'First letters' },
];

/** Bonus: a plain memo with a word hidden in its spacing. The Inspector lens shows where to look. */
export function StegoView({ puzzle, kicker, title, brief, solvedBefore, sound, onSolve, onExplain, next, onReplay }: PuzzleViewProps<StegoPuzzle>) {
  const [lens, setLens] = useState<Lens>(solvedBefore ? 'spacing' : 'off');
  const [done, setDone] = useState(solvedBefore);
  const [error, setError] = useState('');
  const marked = new Set(puzzle.marks);
  const starts = new Set<number>();
  [...puzzle.cover].forEach((c, i) => {
    if (c >= 'A' && c <= 'Z' && (i === 0 || !/[A-Z]/.test(puzzle.cover[i - 1]))) starts.add(i);
  });
  const words: { start: number; text: string }[] = [];
  let start = 0;
  for (const text of puzzle.cover.split(' ')) {
    words.push({ start, text });
    start += text.length + 1;
  }
  const reading = lens === 'spacing' ? readMarks(puzzle.cover, puzzle.marks) : lens === 'first' ? firstLetters(puzzle.cover) : '';

  return (
    <section className="puzzle" aria-labelledby="puzzle-title">
      <DossierHead kicker={kicker} title={title} brief={brief} />
      <div className="card memo" aria-label="Memo">
        <p className="memo-text">
          {words.map((w) => (
            <Fragment key={w.start}>
              <span className="memo-word">
                {[...w.text].map((c, k) => {
                  const i = w.start + k;
                  const hit = (lens === 'spacing' && marked.has(i)) || (lens === 'first' && starts.has(i));
                  return (
                    <span key={i} className={(marked.has(i) ? 'is-spaced' : '') + (hit ? ' is-lit' : '')}>
                      {marked.has(i) ? '\u200b' + c : c}
                    </span>
                  );
                })}
              </span>{' '}
            </Fragment>
          ))}
        </p>
      </div>
      <div className="machine-part">
        <div className="lens-row" role="group" aria-label="Inspector lens">
          <ScanSearch size={18} aria-hidden="true" />
          {LENSES.map((l) => (
            <button
              type="button"
              key={l.key}
              className={'mark-btn' + (lens === l.key ? ' is-on' : '')}
              aria-pressed={lens === l.key}
              onClick={() => {
                primeSound();
                tick(sound);
                setLens(l.key);
              }}
            >
              {l.label}
            </button>
          ))}
        </div>
        {reading && (
          <p className="crib-read">
            <span className="small muted">Lens reads</span>
            <span className="mono crib-text">{reading}</span>
          </p>
        )}
        {!done && (
          <>
            <p className="small">What’s the hidden word?</p>
            <div className="choice-row">
              {puzzle.choices.map((w) => (
                <button
                  type="button"
                  key={w}
                  className="secondary-btn mono"
                  onClick={() => {
                    primeSound();
                    if (w === puzzle.hidden) {
                      setDone(true);
                      setError('');
                      chime(sound);
                      onSolve();
                    } else {
                      clack(sound);
                      setError('Not that one.');
                    }
                  }}
                >
                  {w}
                </button>
              ))}
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </>
        )}
      </div>
      {done ? (
        <SolvedCard onExplain={onExplain} onReplay={onReplay} next={next}>
          <p className="solved-plain">{puzzle.hidden}</p>
        </SolvedCard>
      ) : (
        <Hints hints={hintsFor(puzzle)} />
      )}
    </section>
  );
}
