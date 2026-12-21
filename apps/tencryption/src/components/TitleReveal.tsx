import { useEffect, useState } from 'react';
import { useBackToClose, useBodyScrollLock } from '@hp/shared';
import { ChevronRight, SkipForward } from 'lucide-react';
import { INTRO_INPUT, INTRO_KEY, INTRO_OUTPUT } from '../lib/cipher';
import { chime, primeSound, tick } from '../lib/sound';

const STEP_MS = 620;
const INPUT = INTRO_INPUT.replace(/ /g, '');
const LETTERS = INPUT.length;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

interface TitleRevealProps {
  sound: boolean;
  onDone: () => void;
}

/**
 * The reward for File 10: the intro's machine opened up. HORSE POCKET, the key, and each letter's
 * shift (H + M = T …) adding up to TENCRYPTION. Only shown once File 10 is cracked. Reduced motion
 * shows everything at once.
 */
export function TitleReveal({ sound, onDone }: TitleRevealProps) {
  const [step, setStep] = useState(() => (prefersReducedMotion() ? LETTERS : 0));
  const finished = step >= LETTERS;

  useEffect(() => {
    if (finished) return;
    const id = window.setTimeout(() => {
      if (step + 1 >= LETTERS) chime(sound);
      else tick(sound);
      setStep(step + 1);
    }, STEP_MS);
    return () => window.clearTimeout(id);
  }, [step, finished, sound]);

  // Full-screen overlay (#404): the page behind can't scroll, and Back leaves it the way Skip or Continue does.
  useBodyScrollLock(true);
  useBackToClose(true, onDone);

  // The shift just made: H + M = T, then O + Q = E, and so on.
  const last = step - 1;
  const row = (text: string, cls: string, shown: (i: number) => boolean) => (
    <div className={'reveal-row ' + cls} aria-hidden="true">
      {[...text].map((ch, i) => (
        <span key={i} className={'intro-letter' + (shown(i) ? ' is-shown' : '') + (!finished && i === step ? ' is-next' : '')}>
          {shown(i) ? ch : '·'}
        </span>
      ))}
    </div>
  );

  return (
    <div className="intro" role="dialog" aria-modal="true" aria-labelledby="reveal-title" onPointerDown={primeSound}>
      <div className="intro-card reveal-card">
        <span className="dossier-kicker">Title reveal</span>
        <h2 id="reveal-title" className="visually-hidden">
          Title reveal
        </h2>
        <p className="visually-hidden">
          {INTRO_INPUT} with the Vigenère key {INTRO_KEY} makes {INTRO_OUTPUT}.
        </p>
        <div className="reveal-grid">
          <span className="reveal-label small muted">Plain</span>
          {row(INPUT, 'is-input', () => true)}
          <span className="reveal-label small muted">Key</span>
          {row(INTRO_KEY, 'is-key', (i) => i < step || finished)}
          <span className="reveal-label small muted">Cipher</span>
          {row(INTRO_OUTPUT, 'is-output', (i) => i < step || finished)}
        </div>
        <p className="reveal-sum mono" aria-hidden="true">
          {finished
            ? [...INPUT].map((c, i) => c + '+' + INTRO_KEY[i] + '=' + INTRO_OUTPUT[i]).join('  ')
            : last >= 0
              ? INPUT[last] + ' + ' + INTRO_KEY[last] + ' = ' + INTRO_OUTPUT[last]
              : ' '}
        </p>
        {finished && <p className="reveal-out">{INTRO_OUTPUT}</p>}
        <div className="intro-actions">
          {finished ? (
            <button type="button" className="primary-btn" onClick={onDone} autoFocus>
              Continue <ChevronRight size={17} aria-hidden="true" />
            </button>
          ) : (
            <button type="button" className="ghost-btn" onClick={() => setStep(LETTERS)}>
              <SkipForward size={17} aria-hidden="true" /> Skip
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
