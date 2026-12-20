import { useState } from 'react';
import { Flag, Hash, Minus, Plus } from 'lucide-react';
import { ALPHABET } from '../lib/cipher';
import { digest, toyHash } from '../lib/hash';
import { hintsFor } from '../lib/hints';
import { isCollision, type HashPuzzle } from '../lib/missions';
import { chime, clack, primeSound, tick } from '../lib/sound';
import { DossierHead, Hints, SolvedCard, StepDots } from './Dossier';
import type { PuzzleViewProps } from './PuzzleView';

/** Bonus: spot the altered copy by its digest, then find a collision in a weak toy seal. */
export function HashView({ puzzle, kicker, title, brief, solvedBefore, sound, onSolve, onExplain, next, onReplay }: PuzzleViewProps<HashPuzzle>) {
  const [stage, setStage] = useState(solvedBefore ? 2 : 0);
  const [hashed, setHashed] = useState<boolean[]>(() => puzzle.copies.map(() => false));
  const [word, setWord] = useState(puzzle.word);
  const [error, setError] = useState('');
  const done = stage === 2;

  const turn = (i: number, by: number) => {
    primeSound();
    tick(sound);
    const v = (ALPHABET.indexOf(word[i]) + by + 26) % 26;
    const nextWord = word.slice(0, i) + ALPHABET[v] + word.slice(i + 1);
    setWord(nextWord);
    if (isCollision(puzzle, nextWord)) {
      setStage(2);
      chime(sound);
      onSolve();
    }
  };

  const beatOne = (
    <>
      <p className="small">
        Trusted digest: <strong className="mono">{puzzle.trusted}</strong>
      </p>
      {puzzle.copies.map((c, i) => {
        const d = digest(c);
        return (
          <div className="card copy-card" key={i}>
            <span className="file-tab">Copy {i + 1}</span>
            <p className="envelope-body mono">{c}</p>
            <div className="envelope-actions">
              <button
                type="button"
                className="ghost-btn"
                onClick={() => {
                  primeSound();
                  clack(sound);
                  setHashed(hashed.map((h, k) => h || k === i));
                }}
              >
                <Hash size={16} aria-hidden="true" /> Hash
              </button>
              {hashed[i] && <span className={'mono small seal-result' + (d === puzzle.trusted ? ' is-ok' : ' is-bad')}>{d}</span>}
              <span className="hp-form-spacer" />
              <button
                type="button"
                className="mark-btn is-flag"
                onClick={() => {
                  if (i === puzzle.altered) {
                    chime(sound);
                    setError('');
                    setStage(1);
                  } else {
                    clack(sound);
                    setError('That copy matches the digest.');
                  }
                }}
              >
                <Flag size={15} aria-hidden="true" /> Flag
              </button>
            </div>
          </div>
        );
      })}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </>
  );

  const beatTwo = (
    <>
      <p className="small">
        Toy seal of <strong className="mono">{puzzle.word}</strong>: <strong className="mono">{puzzle.target}</strong>. Make a different word with the same seal.
      </p>
      <div className="letter-dials" role="group" aria-label="Your word">
        {[...word].map((c, i) => (
          <div className="letter-dial" key={i}>
            <button type="button" className="step-btn" aria-label={'Letter ' + (i + 1) + ' up'} disabled={done} onClick={() => turn(i, 1)}>
              <Plus size={20} aria-hidden="true" />
            </button>
            <span className="bank-letter">{c}</span>
            <button type="button" className="step-btn" aria-label={'Letter ' + (i + 1) + ' down'} disabled={done} onClick={() => turn(i, -1)}>
              <Minus size={20} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
      <p className={'power-value mono' + (toyHash(word) === puzzle.target ? ' is-match' : '')} aria-live="polite">
        Seal: <strong>{toyHash(word)}</strong>
      </p>
    </>
  );

  return (
    <section className="puzzle" aria-labelledby="puzzle-title">
      <DossierHead kicker={kicker} title={title} brief={brief} />
      {!done && <StepDots step={stage} total={2} />}
      {done ? (
        <SolvedCard onExplain={onExplain} onReplay={onReplay} next={next} />
      ) : (
        <>
          <div className="machine-part">{stage === 0 ? beatOne : beatTwo}</div>
          <Hints key={stage} hints={hintsFor(puzzle, stage)} />
        </>
      )}
    </section>
  );
}

