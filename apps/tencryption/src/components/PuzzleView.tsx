import { useState, type ReactNode } from 'react';
import { BookOpen, Lightbulb, Stamp } from 'lucide-react';
import { ALPHABET, applyGuess, caesarDecrypt, letterPositions, lettersByFrequency, vigenereDecrypt } from '../lib/cipher';
import { hintsFor } from '../lib/hints';
import {
  givenGuess,
  isCaesarSolved,
  isSubstitutionSolved,
  isVigenereSolved,
  type Puzzle,
  type SubstitutionPuzzle,
} from '../lib/puzzles';
import { chime, clack, primeSound, tick } from '../lib/sound';
import { firstOccurrence, nextOpenInMessage, type CipherSpot } from '../lib/advance';
import { CipherStrip } from './CipherStrip';
import { LetterCounter } from './LetterCounter';
import { Toolbox, ToolboxTool } from './Toolbox';
import { ShiftWheel } from './ShiftWheel';
import { SwapBoard } from './SwapBoard';
import { WheelBank } from './WheelBank';

interface PuzzleViewProps {
  puzzle: Puzzle;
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
}

function fullGuess(p: SubstitutionPuzzle): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < 26; i++) out[p.key[i]] = ALPHABET[i];
  return out;
}

/**
 * One puzzle: the brief, the intercept strip, the machine part for its cipher, free hints, and the
 * solved card. Give it a new key when the puzzle changes so its state starts fresh.
 */
export function PuzzleView({ puzzle, kicker, title, brief, solvedBefore, sound, onSolve, onExplain, next }: PuzzleViewProps) {
  const isSwap = puzzle.kind === 'substitution' || puzzle.kind === 'frequency';
  const locked = new Set(isSwap ? puzzle.givens : []);
  const letters = isSwap
    ? puzzle.kind === 'frequency'
      ? lettersByFrequency(puzzle.cipher)
      : [...new Set(puzzle.cipher.replace(/[^A-Z]/g, ''))].sort()
    : [];

  const [done, setDone] = useState(solvedBefore);
  const [shift, setShift] = useState(() => (solvedBefore && puzzle.kind === 'caesar' ? puzzle.shift : 0));
  const [wheels, setWheels] = useState<number[]>(() =>
    puzzle.kind === 'vigenere' ? [...puzzle.keyword].map((c) => (solvedBefore ? ALPHABET.indexOf(c) : 0)) : []
  );
  const [guess, setGuess] = useState<Record<string, string>>(() => (isSwap ? (solvedBefore ? fullGuess(puzzle) : givenGuess(puzzle)) : {}));
  // The selected cipher letter and the spot in the message being worked on, so assigning moves on in message order.
  const [cursor, setCursor] = useState<CipherSpot | null>(() =>
    isSwap && !solvedBefore ? nextOpenInMessage(puzzle.cipher, givenGuess(puzzle as SubstitutionPuzzle), locked, -1) : null
  );
  const selected = cursor?.letter ?? null;
  const [hintCount, setHintCount] = useState(0);
  const hints = hintsFor(puzzle);

  const finish = (solved: boolean) => {
    if (!solved || done) return;
    setDone(true);
    setCursor(null);
    chime(sound);
    onSolve();
  };

  let decoded: (string | null)[];
  let wheelOf: number[] | undefined;
  let tool: ReactNode;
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
    case 'vigenere': {
      const key = wheels.map((v) => ALPHABET[v]).join('');
      decoded = [...vigenereDecrypt(puzzle.cipher, key)];
      wheelOf = letterPositions(puzzle.cipher).map((p) => (p < 0 ? -1 : p % wheels.length));
      tool = (
        <WheelBank
          wheels={wheels}
          onChange={(i, v) => {
            primeSound();
            tick(sound);
            const nextWheels = wheels.map((w, k) => (k === i ? v : w));
            setWheels(nextWheels);
            finish(isVigenereSolved(puzzle, nextWheels));
          }}
        />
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
      tool = (
        <SwapBoard
            letters={letters}
            guess={guess}
            locked={locked}
            selected={selected}
            onSelect={select}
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
      <header className="dossier-head">
        <span className="dossier-kicker">{kicker}</span>
        <h2 id="puzzle-title" className="dossier-title">
          {title}
        </h2>
        <p className="dossier-brief">{brief}</p>
      </header>

      <CipherStrip
        cipher={puzzle.cipher}
        decoded={decoded}
        wheels={wheelOf}
        selected={selected}
        onPick={isSwap && !done ? (c, index) => setCursor({ letter: c, index }) : undefined}
        solved={done}
        label="Intercept"
      />

      {done ? (
        <div className="solved-card" role="status">
          <span className="solved-stamp">
            <Stamp size={16} aria-hidden="true" /> Decoded
          </span>
          <div className="solved-actions">
            <button type="button" className="secondary-btn" onClick={onExplain}>
              <BookOpen size={17} aria-hidden="true" /> What you just did
            </button>
            {next}
          </div>
        </div>
      ) : (
        <>
          <div className="machine-part">{tool}</div>
          <Toolbox>
            <ToolboxTool title="Frequency">
              {isSwap ? (
                <LetterCounter
                  cipher={puzzle.cipher}
                  guess={guess}
                  selected={selected}
                  onSelect={(c) => {
                    primeSound();
                    clack(sound);
                    setCursor({ letter: c, index: firstOccurrence(puzzle.cipher, c) });
                  }}
                />
              ) : (
                <LetterCounter cipher={puzzle.cipher} guess={{}} selected={null} />
              )}
            </ToolboxTool>
          </Toolbox>
          <div className="hints">
            {hints.slice(0, hintCount).map((h, i) => (
              <p className="hint" key={i}>
                <Lightbulb size={15} aria-hidden="true" /> {h}
              </p>
            ))}
            {hintCount < hints.length && (
              <button type="button" className="ghost-btn hint-btn" onClick={() => setHintCount(hintCount + 1)}>
                <Lightbulb size={17} aria-hidden="true" /> Hint{hintCount > 0 ? ' ' + (hintCount + 1) + ' of ' + hints.length : ''}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
