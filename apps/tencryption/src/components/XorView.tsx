import { useState } from 'react';
import { ChevronRight, LockKeyhole } from 'lucide-react';
import { hintsFor } from '../lib/hints';
import { cribRange, dragCrib, type XorPuzzle } from '../lib/missions';
import { chime, clack, primeSound, tick } from '../lib/sound';
import { bits, hex, showByte, xorBytes } from '../lib/xor';
import { DossierHead, Hints, SolvedCard, StepDots, Stepper } from './Dossier';
import type { PuzzleViewProps } from './PuzzleView';

/** File 8: apply a pad byte by byte, then catch two messages sent with the same pad. */
export function XorView({ puzzle, kicker, title, brief, solvedBefore, sound, onSolve, onExplain, next, onReplay }: PuzzleViewProps<XorPuzzle>) {
  const [stage, setStage] = useState(solvedBefore ? 2 : 0);
  const [applied, setApplied] = useState<boolean[]>(() => puzzle.pad.map(() => false));
  const [focus, setFocus] = useState(0);
  const { min, max } = cribRange(puzzle);
  const [at, setAt] = useState(solvedBefore ? puzzle.cribAt : min);
  const [error, setError] = useState('');
  const done = stage === 2;
  const x = xorBytes(puzzle.c1, puzzle.c2);
  const fragment = dragCrib(puzzle, at);

  const stepOne = (
    <div className="xor-step">
      <p className="small muted">Tap each byte to XOR it with the pad.</p>
      <div className="byte-table" style={{ gridTemplateColumns: 'auto repeat(' + puzzle.pad.length + ', minmax(0, 1fr))' }}>
        <span className="byte-label small">Cipher</span>
        {puzzle.wordCipher.map((b, i) => (
          <button
            type="button"
            key={'c' + i}
            className={'byte-cell' + (focus === i ? ' is-selected' : '') + (applied[i] ? ' is-applied' : '')}
            aria-pressed={applied[i]}
            aria-label={'Byte ' + (i + 1) + (applied[i] ? ': ' + puzzle.word[i] : ': ' + hex(b))}
            onClick={() => {
              primeSound();
              tick(sound);
              setFocus(i);
              setApplied(applied.map((a, k) => (k === i ? !a : a)));
            }}
          >
            {hex(b)}
          </button>
        ))}
        <span className="byte-label small">Pad</span>
        {puzzle.pad.map((b, i) => (
          <span className="byte-cell is-static" key={'p' + i}>
            {hex(b)}
          </span>
        ))}
        <span className="byte-label small">Reads</span>
        {puzzle.wordCipher.map((b, i) => (
          <span className="byte-cell is-static is-plain" key={'r' + i}>
            {applied[i] ? showByte(b ^ puzzle.pad[i]) : '·'}
          </span>
        ))}
      </div>
      <div className="bit-view mono small" aria-label={'Byte ' + (focus + 1) + ' in bits'}>
        <span>{bits(puzzle.wordCipher[focus])}</span>
        <span>⊕ {bits(puzzle.pad[focus])}</span>
        <span className="bit-result">= {bits(puzzle.wordCipher[focus] ^ puzzle.pad[focus])}</span>
      </div>
      {applied.every(Boolean) && (
        <button
          type="button"
          className="primary-btn"
          onClick={() => {
            chime(sound);
            setStage(1);
          }}
        >
          Next step <ChevronRight size={17} aria-hidden="true" />
        </button>
      )}
    </div>
  );

  const stepTwo = (
    <div className="xor-step">
      <p className="small">
        Messages 1 and 2 were sent with the same pad. Message 1 has the word <strong className="mono">{puzzle.crib}</strong>.
      </p>
      <div className="byte-wrap" aria-label="C1 XOR C2">
        <span className="byte-label small">C1 ⊕ C2</span>
        <div className="byte-flow">
          {x.map((b, i) => {
            const inCrib = i >= at - 1 && i <= at + puzzle.crib.length;
            return (
              <span className={'byte-cell is-static' + (inCrib ? ' is-window' : '')} key={i}>
                <span>{hex(b)}</span>
                <span className="byte-under">{inCrib ? showByte(fragment.charCodeAt(i - at + 1)) : ''}</span>
              </span>
            );
          })}
        </div>
      </div>
      {!done && (
        <Stepper
          label="Crib at"
          value={at}
          min={min}
          max={max}
          onChange={(n) => {
            primeSound();
            tick(sound);
            setError('');
            setAt(n);
          }}
        />
      )}
      <p className="crib-read">
        <span className="small muted">Message 2 reads there</span>
        <span className="mono crib-text">{[...fragment].map((c) => showByte(c.charCodeAt(0))).join('').replace(/ /g, '␣')}</span>
      </p>
      {!done && (
        <div className="confirm-row">
          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              if (at === puzzle.cribAt) {
                setStage(2);
                chime(sound);
                onSolve();
              } else {
                clack(sound);
                setError('That doesn’t read as words.');
              }
            }}
          >
            <LockKeyhole size={17} aria-hidden="true" /> Lock in
          </button>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );

  return (
    <section className="puzzle" aria-labelledby="puzzle-title">
      <DossierHead kicker={kicker} title={title} brief={brief} />
      {!done && <StepDots step={stage} total={2} />}
      <div className="machine-part">{stage === 0 ? stepOne : stepTwo}</div>
      {done ? (
        <SolvedCard onExplain={onExplain} onReplay={onReplay} next={next}>
          <p className="solved-plain">Message 2: …{puzzle.plain}…</p>
        </SolvedCard>
      ) : (
        <Hints key={stage} hints={hintsFor(puzzle, stage)} />
      )}
    </section>
  );
}
