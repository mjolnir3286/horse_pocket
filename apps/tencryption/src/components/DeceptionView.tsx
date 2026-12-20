import { useState } from 'react';
import { caesarDecrypt } from '../lib/cipher';
import { hintsFor } from '../lib/hints';
import { isDeskSolved, type DeceptionPuzzle, type Mark } from '../lib/missions';
import { isCaesarSolved } from '../lib/puzzles';
import { chime, clack, primeSound, tick } from '../lib/sound';
import { CipherStrip } from './CipherStrip';
import { DossierHead, Hints, SolvedCard, StepDots } from './Dossier';
import { EnvelopeDesk } from './EnvelopeDesk';
import { StripTools, type PuzzleViewProps } from './PuzzleView';
import { ShiftWheel } from './ShiftWheel';

/** File 7: sort the envelopes against the station rules, then read the genuine one. */
export function DeceptionView({ puzzle, kicker, title, brief, solvedBefore, sound, onSolve, onExplain, next, onReplay }: PuzzleViewProps<DeceptionPuzzle>) {
  const [stage, setStage] = useState(solvedBefore ? 2 : 0);
  const [marks, setMarks] = useState<(Mark | null)[]>(() => puzzle.envelopes.map(() => null));
  const [error, setError] = useState('');
  const [shift, setShift] = useState(solvedBefore ? puzzle.shift : 0);
  const done = stage === 2;

  return (
    <section className="puzzle" aria-labelledby="puzzle-title">
      <DossierHead kicker={kicker} title={title} brief={brief} />
      {!done && <StepDots step={stage} total={2} />}
      {stage === 0 ? (
        <>
          <EnvelopeDesk
            rules={puzzle.rules}
            envelopes={puzzle.envelopes}
            marks={marks}
            onCheck={() => {
              primeSound();
              clack(sound);
            }}
            onMark={(i, m) => {
              primeSound();
              tick(sound);
              setError('');
              setMarks(marks.map((x, k) => (k === i ? m : x)));
            }}
          />
          <div className="confirm-row">
            <button
              type="button"
              className="primary-btn"
              disabled={marks.some((m) => m === null)}
              onClick={() => {
                if (isDeskSolved(puzzle.envelopes, marks)) {
                  chime(sound);
                  setStage(1);
                } else setError('Not quite. Check each envelope against the rules.');
              }}
            >
              Confirm
            </button>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </div>
        </>
      ) : (
        <>
          <CipherStrip cipher={puzzle.cipher} decoded={[...caesarDecrypt(puzzle.cipher, shift)]} solved={done} label="Genuine intercept" />
          {!done && (
            <div className="machine-part">
              <ShiftWheel
                shift={shift}
                label="Turn the shift wheel"
                onChange={(n) => {
                  primeSound();
                  tick(sound);
                  setShift(n);
                  if (isCaesarSolved(puzzle, n)) {
                    setStage(2);
                    chime(sound);
                    onSolve();
                  }
                }}
              />
            </div>
          )}
        </>
      )}
      {done ? (
        <SolvedCard onExplain={onExplain} onReplay={onReplay} next={next} />
      ) : (
        <>
          {stage === 1 && <StripTools cipher={puzzle.cipher} />}
          <Hints key={stage} hints={hintsFor(puzzle, stage)} />
        </>
      )}
    </section>
  );
}
