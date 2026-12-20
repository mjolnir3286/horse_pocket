import { useState } from 'react';
import { KeyRound, LockKeyhole } from 'lucide-react';
import { fingerprint, modPow } from '../lib/exchange';
import { hintsFor } from '../lib/hints';
import type { ExchangePuzzle } from '../lib/missions';
import { chime, clack, primeSound, tick } from '../lib/sound';
import { DossierHead, Hints, SolvedCard, StepDots, Stepper } from './Dossier';
import { KeyPicker } from './KeyPicker';
import { PowerDial } from './PowerDial';
import type { PuzzleViewProps } from './PuzzleView';

/** File 9: a tiny Diffie–Hellman exchange, then Eve's view, then a swapped key to catch. */
export function ExchangeView({ puzzle, kicker, title, brief, solvedBefore, sound, onSolve, onExplain, next, onReplay }: PuzzleViewProps<ExchangePuzzle>) {
  const { p, g, a, A, B, M, shared } = puzzle;
  const [stage, setStage] = useState(solvedBefore ? 3 : 0);
  const [count, setCount] = useState(0);
  const [guess, setGuess] = useState(1);
  const [error, setError] = useState('');
  const done = stage === 3;
  const fail = (message: string) => {
    clack(sound);
    setError(message);
  };

  let body;
  if (stage === 0) {
    body = (
      <>
        <dl className="wire card small">
          <dt>On the wire</dt>
          <dd className="mono">
            p = {p}, g = {g}
          </dd>
          <dt>Your secret</dt>
          <dd className="mono">a = {a}</dd>
          <dt>You sent</dt>
          <dd className="mono">
            A = {g}
            <sup>{a}</sup> mod {p} = {A}
          </dd>
          <dt>Bob sent</dt>
          <dd className="mono">B = {B}</dd>
        </dl>
        <PowerDial
          base={B}
          p={p}
          count={count}
          label="Multiply by Bob's number"
          onStep={() => {
            primeSound();
            tick(sound);
            setError('');
            setCount(count + 1);
          }}
          onReset={() => {
            setError('');
            setCount(0);
          }}
        />
        <div className="confirm-row">
          <button
            type="button"
            className="primary-btn"
            disabled={count === 0}
            onClick={() => {
              if (count === a) {
                chime(sound);
                setError('');
                setStage(1);
              } else fail('That’s B to the power ' + count + '. You need the power of your secret.');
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
      </>
    );
  } else if (stage === 1) {
    const v = modPow(g, guess, p);
    body = (
      <>
        <p className="match-line small" role="status">
          <KeyRound size={15} aria-hidden="true" /> Bob worked out A<sup>b</sup> mod {p} = <strong>{shared}</strong>. Same number as yours.
        </p>
        <dl className="wire card small">
          <dt>Now you’re Eve. You saw</dt>
          <dd className="mono">
            p = {p}, g = {g}, A = {A}, B = {B}
          </dd>
        </dl>
        <Stepper
          label="Try x"
          value={guess}
          min={1}
          max={p - 2}
          onChange={(n) => {
            primeSound();
            tick(sound);
            setError('');
            setGuess(n);
          }}
        />
        <input
          type="range"
          className="shift-range"
          min={1}
          max={p - 2}
          value={guess}
          aria-label="Try x"
          onChange={(e) => {
            tick(sound);
            setError('');
            setGuess(Number(e.target.value));
          }}
        />
        <p className={'power-value mono' + (v === A ? ' is-match' : '')} aria-live="polite">
          {g}
          <sup>{guess}</sup> mod {p} = <strong>{v}</strong>
        </p>
        <div className="confirm-row">
          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              if (v === A) {
                chime(sound);
                setError('');
                setStage(2);
              } else fail('That doesn’t match A.');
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
      </>
    );
  } else {
    body = (
      <>
        {stage === 2 && (
          <p className="match-line small" role="status">
            <KeyRound size={15} aria-hidden="true" /> Eve found a = {guess}, so B<sup>{guess}</sup> mod {p} = <strong>{shared}</strong>. Tiny numbers fall fast.
          </p>
        )}
        <KeyPicker
          p={p}
          g={g}
          real={B}
          fake={M}
          verified={fingerprint(p, g, B)}
          swap={(p + B) % 2 === 0}
          done={done}
          onPick={(ok) => {
            primeSound();
            if (ok) {
              setStage(3);
              chime(sound);
              onSolve();
            } else fail('That fingerprint isn’t Bob’s.');
          }}
        />
        {error && !done && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </>
    );
  }

  return (
    <section className="puzzle" aria-labelledby="puzzle-title">
      <DossierHead kicker={kicker} title={title} brief={brief} />
      {!done && <StepDots step={stage} total={3} />}
      <div className="machine-part">{body}</div>
      {done ? (
        <SolvedCard onExplain={onExplain} onReplay={onReplay} next={next} />
      ) : (
        <Hints key={stage} hints={hintsFor(puzzle, stage)} />
      )}
    </section>
  );
}

