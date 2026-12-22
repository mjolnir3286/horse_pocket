import { useState, type ReactNode } from 'react';
import type { ToastOptions } from '@hp/shared';
import { ALPHABET, applyGuess, caesarDecrypt, letterPositions, lettersByFrequency, vigenereDecrypt } from '../lib/cipher';
import { hintsFor } from '../lib/hints';
import {
  MAX_PERIOD,
  MIN_PERIOD,
  givenGuess,
  isBreakingSolved,
  isCaesarSolved,
  isSubstitutionSolved,
  isVigenereSolved,
  type BreakingPuzzle,
  type CaesarPuzzle,
  type SubstitutionPuzzle,
  type TranspositionPuzzle,
  type VigenerePuzzle,
} from '../lib/puzzles';
import { chime, clack, primeSound, tick } from '../lib/sound';
import { columnChunks, groupsOfFive, padLetters, readGrid, solvingArrangement } from '../lib/transposition';
import { firstOccurrence, nextOpenInMessage, type CipherSpot } from '../lib/advance';
import { CipherStrip } from './CipherStrip';
import { ColumnGrid } from './ColumnGrid';
import { DossierHead, Hints, SolvedCard, Stepper } from './Dossier';
import { KeyLengthAnalyzer } from './KeyLengthAnalyzer';
import { LetterCounter } from './LetterCounter';
import { Toolbox, ToolboxTool } from './Toolbox';
import { ShiftWheel } from './ShiftWheel';
import { SwapBoard } from './SwapBoard';
import { WheelBank } from './WheelBank';

/** The puzzles that work on one intercept strip. */
export type StripPuzzle = CaesarPuzzle | SubstitutionPuzzle | VigenerePuzzle | BreakingPuzzle | TranspositionPuzzle;

export interface PuzzleViewProps<P = StripPuzzle> {
  puzzle: P;
  kicker: string;
  title: string;
  brief: string;
  /** Already cracked: open it decoded. */
  solvedBefore: boolean;
  sound: boolean;
  onSolve: () => void;
  onExplain: () => void;
  /** The main button on the solved card, such as "Next file". */
  next?: ReactNode;
  /** Starts the puzzle over for this visit, without changing saved progress. */
  onReplay?: () => void;
  /** The app's toast, used for the Undo toast on Clear all. */
  showToast?: (message: string, options?: ToastOptions) => void;
}

function fullGuess(p: SubstitutionPuzzle): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < 26; i++) out[p.key[i]] = ALPHABET[i];
  return out;
}

const identity = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Toolbox tools for an intercept strip: letter counts and key-length analysis. */
export function StripTools({ cipher, counter }: { cipher: string; counter?: ReactNode }) {
  return (
    <Toolbox>
      <ToolboxTool title="Frequency">{counter ?? <LetterCounter cipher={cipher} guess={{}} selected={null} />}</ToolboxTool>
      <ToolboxTool title="Key length">
        <KeyLengthAnalyzer cipher={cipher} />
      </ToolboxTool>
    </Toolbox>
  );
}

/**
 * One puzzle on an intercept strip: the brief, the strip, the machine part for its cipher, the
 * Toolbox, free hints, and the solved card. Give it a new key when the puzzle changes so its state
 * starts fresh.
 */
export function PuzzleView({ puzzle, kicker, title, brief, solvedBefore, sound, onSolve, onExplain, next, onReplay, showToast }: PuzzleViewProps) {
  const isSwap = puzzle.kind === 'substitution' || puzzle.kind === 'frequency';
  const locked = new Set(isSwap ? puzzle.givens : []);
  const letters = isSwap
    ? puzzle.kind === 'frequency'
      ? lettersByFrequency(puzzle.cipher)
      : [...new Set(puzzle.cipher.replace(/[^A-Z]/g, ''))].sort()
    : [];

  const [done, setDone] = useState(solvedBefore);
  const [shift, setShift] = useState(() => (solvedBefore && puzzle.kind === 'caesar' ? puzzle.shift : 0));
  const [wheels, setWheels] = useState<number[]>(() => {
    if (puzzle.kind === 'vigenere' || (puzzle.kind === 'breaking' && solvedBefore)) {
      return [...puzzle.keyword].map((c) => (solvedBefore ? ALPHABET.indexOf(c) : 0));
    }
    return puzzle.kind === 'breaking' ? [0, 0] : [];
  });
  const [cols, setCols] = useState(() => (puzzle.kind === 'transposition' && solvedBefore ? puzzle.order.length : 2));
  const [arrangement, setArrangement] = useState<number[]>(() =>
    puzzle.kind === 'transposition' && solvedBefore ? solvingArrangement(puzzle.order) : identity(2)
  );
  const [pickedCol, setPickedCol] = useState<number | null>(null);
  const [guess, setGuess] = useState<Record<string, string>>(() => (isSwap ? (solvedBefore ? fullGuess(puzzle) : givenGuess(puzzle)) : {}));
  // The selected cipher letter and the spot in the message being worked on, so assigning moves on in message order.
  const [cursor, setCursor] = useState<CipherSpot | null>(() =>
    isSwap && !solvedBefore ? nextOpenInMessage(puzzle.cipher, givenGuess(puzzle as SubstitutionPuzzle), locked, -1) : null
  );
  const selected = cursor?.letter ?? null;
  const hints = hintsFor(puzzle);

  const finish = (solved: boolean) => {
    if (!solved || done) return;
    setDone(true);
    setCursor(null);
    setPickedCol(null);
    chime(sound);
    onSolve();
  };

  const turnWheel = (i: number, v: number, check: (w: number[]) => boolean) => {
    primeSound();
    tick(sound);
    const nextWheels = wheels.map((w, k) => (k === i ? v : w));
    setWheels(nextWheels);
    finish(check(nextWheels));
  };

  let stripCipher = puzzle.cipher;
  let decoded: (string | null)[];
  let wheelOf: number[] | undefined;
  let tool: ReactNode;
  let counter: ReactNode | undefined;
  switch (puzzle.kind) {
    case 'caesar':
      decoded = [...caesarDecrypt(puzzle.cipher, shift)];
      tool = (
        <ShiftWheel
          shift={shift}
          label="Turn the shift wheel"
          onChange={(n) => {
            primeSound();
            tick(sound);
            setShift(n);
            finish(isCaesarSolved(puzzle, n));
          }}
        />
      );
      break;
    case 'vigenere':
    case 'breaking': {
      const p = puzzle;
      const key = wheels.map((v) => ALPHABET[v]).join('');
      decoded = [...vigenereDecrypt(p.cipher, key)];
      wheelOf = letterPositions(p.cipher).map((pos) => (pos < 0 ? -1 : pos % wheels.length));
      const check = (w: number[]) => (p.kind === 'vigenere' ? isVigenereSolved(p, w) : isBreakingSolved(p, w));
      tool = (
        <>
          {p.kind === 'breaking' && !done && (
            <Stepper
              label="Wheels"
              value={wheels.length}
              min={MIN_PERIOD}
              max={MAX_PERIOD}
              onChange={(n) => {
                primeSound();
                clack(sound);
                const nextWheels = Array.from({ length: n }, (_, i) => wheels[i] ?? 0);
                setWheels(nextWheels);
                finish(check(nextWheels));
              }}
            />
          )}
          <WheelBank wheels={wheels} onChange={(i, v) => turnWheel(i, v, check)} />
        </>
      );
      break;
    }
    case 'transposition': {
      const p = puzzle;
      const chunks = columnChunks(p.cipher, cols);
      const reading = chunks ? readGrid(chunks, arrangement) : null;
      stripCipher = groupsOfFive(p.cipher);
      decoded = reading ? [...groupsOfFive(reading)] : [...stripCipher].map((c) => (c === ' ' ? ' ' : null));
      const answer = padLetters(p.plain, p.order.length);
      tool = (
        <>
          {!done && (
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
          )}
          <ColumnGrid
            chunks={chunks}
            arrangement={arrangement}
            letters={p.cipher.length}
            cols={cols}
            selected={pickedCol}
            onPick={
              done
                ? undefined
                : (c) => {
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
                    if (chunks) finish(readGrid(chunks, nextArr) === answer);
                  }
            }
          />
          {done && <p className="solved-plain">{p.plain}</p>}
        </>
      );
      break;
    }
    default: {
      const p = puzzle;
      decoded = applyGuess(p.cipher, guess);
      // Picked from the board or the letter counter: work from that letter's first spot in the message.
      const select = (c: string) => {
        primeSound();
        clack(sound);
        setCursor({ letter: c, index: firstOccurrence(p.cipher, c) });
      };
      counter = <LetterCounter cipher={p.cipher} guess={guess} selected={selected} onSelect={select} />;
      tool = (
        <SwapBoard
          letters={letters}
          guess={guess}
          locked={locked}
          selected={selected}
          onSelect={select}
          hasEntered={Object.keys(guess).some((c) => !locked.has(c))}
          onClearAll={() => {
            primeSound();
            clack(sound);
            const before = { guess, cursor };
            const fresh = givenGuess(p);
            setGuess(fresh);
            setCursor(nextOpenInMessage(p.cipher, fresh, locked, -1));
            showToast?.('Cleared all guesses.', {
              action: {
                label: 'Undo',
                onAction: () => {
                  setGuess(before.guess);
                  setCursor(before.cursor);
                },
              },
            });
          }}
          onAssign={(plain) => {
            if (!selected || locked.has(selected)) return;
            if (plain && [...locked].some((l) => guess[l] === plain)) return;
            primeSound();
            tick(sound);
            const nextGuess: Record<string, string> = {};
            for (const [c, v] of Object.entries(guess)) if (c !== selected && v !== plain) nextGuess[c] = v;
            if (plain) nextGuess[selected] = plain;
            setGuess(nextGuess);
            if (plain) setCursor(nextOpenInMessage(p.cipher, nextGuess, locked, cursor?.index ?? -1) ?? cursor);
            finish(isSubstitutionSolved(p, nextGuess));
          }}
        />
      );
    }
  }

  return (
    <section className="puzzle" aria-labelledby="puzzle-title">
      <DossierHead kicker={kicker} title={title} brief={brief} />

      <CipherStrip
        cipher={stripCipher}
        decoded={decoded}
        wheels={wheelOf}
        selected={selected}
        onPick={isSwap && !done ? (c, index) => setCursor({ letter: c, index }) : undefined}
        solved={done}
        label="Intercept"
      />

      {done ? (
        <>
          {puzzle.kind === 'transposition' && <div className="machine-part">{tool}</div>}
          <SolvedCard onExplain={onExplain} onReplay={onReplay} next={next} />
        </>
      ) : (
        <>
          <div className="machine-part">{tool}</div>
          <StripTools cipher={puzzle.cipher} counter={counter} />
          <Hints hints={hints} />
        </>
      )}
    </section>
  );
}
