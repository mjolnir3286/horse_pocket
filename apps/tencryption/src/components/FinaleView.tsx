import { useState } from 'react';
import { Send } from 'lucide-react';
import { ALPHABET, letterPositions, vigenereDecrypt } from '../lib/cipher';
import { hintsFor } from '../lib/hints';
import { isDeskSolved, type FinalePuzzle, type Mark } from '../lib/missions';
import { chime, clack, primeSound, tick } from '../lib/sound';
import { columnChunks, groupsOfFive, padLetters, readGrid } from '../lib/transposition';
import { CipherStrip } from './CipherStrip';
import { ColumnGrid } from './ColumnGrid';
import { DossierHead, Hints, SolvedCard, StepDots, Stepper } from './Dossier';
import { EnvelopeDesk } from './EnvelopeDesk';
import { KeyPicker } from './KeyPicker';
import { PowerDial } from './PowerDial';
import { StripTools, type PuzzleViewProps } from './PuzzleView';
import { WheelBank } from './WheelBank';

const STAGES = ['Envelopes', 'Layers', 'Handshake'];
const identity = (n: number) => Array.from({ length: n }, (_, i) => i);

/** File 10: three stages that use everything so far. Winning it opens the title reveal. */
export function FinaleView({ puzzle, kicker, title, brief, solvedBefore, sound, onSolve, onExplain, next, onReplay }: PuzzleViewProps<FinalePuzzle>) {
  const x = puzzle.exchange;
  const [stage, setStage] = useState(solvedBefore ? 3 : 0);
  const [marks, setMarks] = useState<(Mark | null)[]>(() => puzzle.envelopes.map(() => null));
  const [layer, setLayer] = useState(0);
  const [cols, setCols] = useState(2);
  const [arrangement, setArrangement] = useState<number[]>(() => identity(2));
  const [pickedCol, setPickedCol] = useState<number | null>(null);
  const [wheels, setWheels] = useState<number[]>([0, 0, 0]);
  const [keyAccepted, setKeyAccepted] = useState(false);
  const [count, setCount] = useState(0);
  const [error, setError] = useState('');
  const done = stage === 3;
  const fail = (message: string) => {
    clack(sound);
    setError(message);
  };
  const advance = (next: number) => {
    chime(sound);
    setError('');
    setStage(next);
  };
  const errorLine = error ? (
    <p className="form-error" role="alert">
      {error}
    </p>
  ) : null;

  let body;
  if (stage === 0) {
    body = (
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
            setMarks(marks.map((v, k) => (k === i ? m : v)));
          }}
        />
        <div className="confirm-row">
          <button
            type="button"
            className="primary-btn"
            disabled={marks.some((m) => m === null)}
            onClick={() => (isDeskSolved(puzzle.envelopes, marks) ? advance(1) : fail('Not quite. Check each envelope against the rules.'))}
          >
            Confirm
          </button>
          {errorLine}
        </div>
      </>
    );
  } else if (stage === 1 && layer === 0) {
    const chunks = columnChunks(puzzle.cipher, cols);
    const reading = chunks ? readGrid(chunks, arrangement) : null;
    const strip = groupsOfFive(puzzle.cipher);
    const answer = padLetters(puzzle.middle, puzzle.order.length);
    body = (
      <>
        <CipherStrip
          cipher={strip}
          decoded={reading ? [...groupsOfFive(reading)] : [...strip].map((c) => (c === ' ' ? ' ' : null))}
          label="Layer 1"
        />
        <Stepper
          label="Columns"
          value={cols}
          min={2}
          max={8}
          onChange={(n) => {
            primeSound();
            clack(sound);
            setCols(n);
            setArrangement(identity(n));
            setPickedCol(null);
          }}
        />
        <ColumnGrid
          chunks={chunks}
          arrangement={arrangement}
          letters={puzzle.cipher.length}
          cols={cols}
          selected={pickedCol}
          onPick={(c) => {
            primeSound();
            if (pickedCol === null) {
              clack(sound);
              setPickedCol(c);
              return;
            }
            tick(sound);
            const nextArr = [...arrangement];
            [nextArr[pickedCol], nextArr[c]] = [nextArr[c], nextArr[pickedCol]];
            setArrangement(nextArr);
            setPickedCol(null);
            if (chunks && readGrid(chunks, nextArr) === answer) {
              chime(sound);
              setLayer(1);
            }
          }}
        />
      </>
    );
  } else if (stage === 1) {
    const key = wheels.map((v) => ALPHABET[v]).join('');
    body = (
      <>
        <CipherStrip
          cipher={puzzle.middle}
          decoded={[...vigenereDecrypt(puzzle.middle, key)]}
          wheels={letterPositions(puzzle.middle).map((pos) => (pos < 0 ? -1 : pos % 3))}
          label="Layer 2"
        />
        <WheelBank
          wheels={wheels}
          onChange={(i, v) => {
            primeSound();
            tick(sound);
            const nextWheels = wheels.map((w, k) => (k === i ? v : w));
            setWheels(nextWheels);
            if (vigenereDecrypt(puzzle.middle, nextWheels.map((w) => ALPHABET[w]).join('')) === puzzle.plain) advance(2);
          }}
        />
      </>
    );
  } else {
    body = (
      <>
        {stage === 2 && <p className="solved-plain">{puzzle.plain}</p>}
        <KeyPicker
          p={x.p}
          g={x.g}
          real={x.B}
          fake={x.M}
          verified={puzzle.fingerprint}
          swap={(x.p + x.B) % 2 === 1}
          done={keyAccepted || done}
          onPick={(ok) => {
            primeSound();
            if (ok) {
              tick(sound);
              setError('');
              setKeyAccepted(true);
            } else fail('That fingerprint isn’t Bob’s.');
          }}
        />
        {keyAccepted && !done && (
          <>
            <p className="small">
              Your secret is <span className="mono">a = {x.a}</span>. Work out the shared key to send the reply.
            </p>
            <PowerDial
              base={x.B}
              p={x.p}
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
          </>
        )}
        {!done && (
          <div className="confirm-row">
            {keyAccepted && (
              <button
                type="button"
                className="primary-btn"
                disabled={count === 0}
                onClick={() => {
                  if (count === x.a) {
                    setStage(3);
                    chime(sound);
                    onSolve();
                  } else fail('That’s B to the power ' + count + '. You need the power of your secret.');
                }}
              >
                <Send size={17} aria-hidden="true" /> Send reply
              </button>
            )}
            {errorLine}
          </div>
        )}
      </>
    );
  }

  return (
    <section className="puzzle" aria-labelledby="puzzle-title">
      <DossierHead kicker={kicker} title={title} brief={brief} />
      {!done && <StepDots step={stage} total={3} label="Stage" name={STAGES[stage]} />}
      {done ? (
        <SolvedCard onExplain={onExplain} onReplay={onReplay} next={next}>
          <p className="solved-plain">{puzzle.plain}</p>
        </SolvedCard>
      ) : (
        <>
          <div className="machine-part">{body}</div>
          {stage === 1 && <StripTools cipher={layer === 0 ? puzzle.cipher : puzzle.middle} />}
          <Hints key={stage + ':' + layer} hints={hintsFor(puzzle, stage, layer)} />
        </>
      )}
    </section>
  );
}
