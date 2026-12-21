import { useEffect, useState } from 'react';
import { useBackToClose, useBodyScrollLock } from '@hp/shared';
import { ChevronRight, SkipForward } from 'lucide-react';
import { INTRO_INPUT, INTRO_OUTPUT } from '../lib/cipher';
import { primeSound, tick } from '../lib/sound';

const STEP_MS = 320;
const LETTERS = INTRO_INPUT.replace(/ /g, '').length;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

interface IntroProps {
  sound: boolean;
  onDone: () => void;
}

/**
 * Opening animation: HORSE POCKET feeds into the machine one letter at a time and comes out as
 * TENCRYPTION. The machine's key is never shown. Reduced motion shows the finished result at once.
 */
export function Intro({ sound, onDone }: IntroProps) {
  const [step, setStep] = useState(() => (prefersReducedMotion() ? LETTERS : 0));
  const finished = step >= LETTERS;

  useEffect(() => {
    if (finished) return;
    const id = window.setInterval(() => {
      setStep((s) => Math.min(LETTERS, s + 1));
      tick(sound);
    }, STEP_MS);
    return () => window.clearInterval(id);
  }, [finished, sound]);

  // Full-screen overlay (#404): the page behind can't scroll, and Back leaves it the way Skip or Continue does.
  useBodyScrollLock(true);
  useBackToClose(true, onDone);

  let fed = 0;
  return (
    <div className="intro" role="dialog" aria-modal="true" aria-labelledby="intro-title" onPointerDown={primeSound}>
      <div className="intro-card">
        <span className="dossier-kicker">Incoming transmission</span>
        <h2 id="intro-title" className="visually-hidden">
          Tencryption
        </h2>
        <div className="intro-input" aria-label={INTRO_INPUT}>
          {[...INTRO_INPUT].map((ch, i) => {
            if (ch === ' ') return <span key={i} className="intro-gap" />;
            const index = fed++;
            return (
              <span key={i} className={'intro-letter' + (index < step ? ' is-fed' : index === step ? ' is-next' : '')} aria-hidden="true">
                {ch}
              </span>
            );
          })}
        </div>
        <div className={'intro-machine' + (finished ? ' is-idle' : ' is-running')} aria-hidden="true">
          <span className="intro-rotor" />
          <span className="intro-rotor" />
          <span className="intro-rotor" />
        </div>
        <div className="intro-output" aria-live="polite" aria-label={finished ? INTRO_OUTPUT : undefined}>
          {[...INTRO_OUTPUT].map((ch, i) => (
            <span key={i} className={'intro-letter is-out' + (i < step ? ' is-shown' : '')} aria-hidden="true">
              {i < step ? ch : '·'}
            </span>
          ))}
        </div>
        <div className="intro-actions">
          {finished ? (
            <button type="button" className="primary-btn" onClick={onDone} autoFocus>
              Continue <ChevronRight size={17} aria-hidden="true" />
            </button>
          ) : (
            <button type="button" className="ghost-btn" onClick={onDone}>
              <SkipForward size={17} aria-hidden="true" /> Skip
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
