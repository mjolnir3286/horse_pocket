import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import {
  LEVER_THRESHOLD,
  SLOT_REELS,
  SLOT_SETTLE_MS,
  SLOT_SPIN_TICK_MS,
  leverPulled,
  rollSlot,
  slotStopTimes,
  type SlotReel,
  type SlotRoll,
} from '../lib/slot';
import { buzzJackpot, buzzSpin, buzzTick } from '../lib/buzz';
import type { RandomIndex } from '../lib/dice';

/** Digits on one reel strip: enough copies to spin through several turns before stopping. */
const STRIP_COPIES = 8;
const STRIP: number[] = Array.from({ length: STRIP_COPIES * 10 }, (_, i) => i % 10);
/** Speed of a spinning reel, in digits per ms. */
const SPIN_SPEED = 0.022;
/** How many digits a stopping reel travels while it settles. */
const SETTLE_DIGITS = 4;

type ReelPhase = 'idle' | 'spinning' | 'settling' | 'stopped';

interface ReelMotion {
  phase: ReelPhase;
  /** Position in digits from the top of the strip (fractional while moving). */
  pos: number;
  from: number;
  to: number;
  startedAt: number;
}

export interface SlotMachineProps {
  reducedMotion: boolean;
  vibrate: boolean;
  random: RandomIndex;
  /** Each new value asks for a pull (a shake). */
  rollSignal: number;
  shakeSignal: boolean;
  /** A pull started: the result is known already, and the spin begins. */
  /** One reel stopped. */
  /** The hundreds reel settled. */
  onLanded: (result: SlotRoll, shake: boolean) => void;
  /** Reports whether a spin is in flight. */
  onBusyChange: (busy: boolean) => void;
}

function initialMotion(): Record<SlotReel, ReelMotion> {
  const make = (): ReelMotion => ({ phase: 'idle', pos: 0, from: 0, to: 0, startedAt: 0 });
  return { hundreds: make(), tens: make(), ones: make() };
}

/** Where a reel sits when it shows `digit`, at the copy nearest the middle of the strip. */
function restPos(digit: number): number {
  return 30 + digit;
}

/**
 * The d100 Slot machine: three reels (hundreds, tens, ones) in a cabinet with marquee lights, and a
 * pull lever on the right. Drag the lever down, tap it, or press Space or Enter to pull. The reels
 * stop right to left. With reduced motion the result shows at once.
 */
export function SlotMachine({ reducedMotion, vibrate, random, rollSignal, shakeSignal, onLanded, onBusyChange }: SlotMachineProps) {
  const [result, setResult] = useState<SlotRoll | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [landed, setLanded] = useState(false);
  const [stopped, setStopped] = useState<Record<SlotReel, boolean>>({ hundreds: true, tens: true, ones: true });
  const motion = useRef<Record<SlotReel, ReelMotion>>(initialMotion());
  const strips = useRef<Partial<Record<SlotReel, HTMLDivElement | null>>>({});
  const frame = useRef<number | null>(null);
  const timers = useRef<number[]>([]);
  const busy = useRef(false);
  const current = useRef<SlotRoll | null>(null);
  const fromShake = useRef(false);
  const digitH = useRef(64);

  const paint = useCallback(() => {
    for (const reel of SLOT_REELS) {
      const el = strips.current[reel];
      if (el) el.style.transform = 'translateY(' + -motion.current[reel].pos * digitH.current + 'px)';
    }
  }, []);

  const stopLoop = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  };

  useEffect(
    () => () => {
      stopLoop();
      timers.current.forEach((id) => window.clearTimeout(id));
    },
    []
  );

  const measure = () => {
    const el = strips.current.ones?.parentElement;
    if (el && el.clientHeight > 0) digitH.current = el.clientHeight;
  };

  // Keep the reels on their digits when the window or digit size changes.
  useEffect(() => {
    const onResize = () => {
      measure();
      paint();
    };
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [paint]);

  const tickRef = useRef<(now: number) => void>(() => {});
  const tick = useCallback(
    (now: number) => {
      let moving = false;
      for (const reel of SLOT_REELS) {
        const m = motion.current[reel];
        if (m.phase === 'spinning') {
          m.pos += SPIN_SPEED * 16;
          // Loop within the strip, keeping the same digit showing.
          if (m.pos > 50) m.pos -= 20;
          moving = true;
        } else if (m.phase === 'settling') {
          const t = Math.min(1, (now - m.startedAt) / SLOT_SETTLE_MS);
          // Ease out with a tiny overshoot, like a reel settling into its notch.
          const c = 1.2;
          const eased = 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
          m.pos = m.from + (m.to - m.from) * eased;
          if (t >= 1) {
            m.pos = m.to;
            m.phase = 'stopped';
          } else moving = true;
        }
      }
      paint();
      frame.current = moving ? requestAnimationFrame((now) => tickRef.current(now)) : null;
    },
    [paint]
  );
  useEffect(() => {
    tickRef.current = tick;
  }, [tick]);

  // Light ticks while the reels spin.
  const spinTicks = useRef<number | null>(null);
  const stopSpinTicks = useCallback(() => {
    if (spinTicks.current !== null) window.clearInterval(spinTicks.current);
    spinTicks.current = null;
  }, []);
  const startSpinTicks = useCallback(() => {
    stopSpinTicks();
    if (vibrate) spinTicks.current = window.setInterval(() => buzzSpin(vibrate), SLOT_SPIN_TICK_MS);
  }, [stopSpinTicks, vibrate]);
  useEffect(() => stopSpinTicks, [stopSpinTicks]);

  const finish = useCallback(() => {
    const res = current.current;
    // Already finished (for example settled early by a tap): never record a roll twice.
    if (!busy.current) return;
    stopSpinTicks();
    busy.current = false;
    setSpinning(false);
    setLanded(true);
    onBusyChange(false);
    if (res) {
      if (res.value === 100) buzzJackpot(vibrate);
      else if (reducedMotion) buzzTick(vibrate);
      onLanded(res, fromShake.current);
    }
  }, [onBusyChange, onLanded, vibrate, reducedMotion, stopSpinTicks]);

  const pull = useCallback(
    (shake: boolean) => {
      if (busy.current) return;
      const res = rollSlot(random);
      current.current = res;
      fromShake.current = shake;
      busy.current = true;
      onBusyChange(true);
      setResult(res);
      setLanded(false);
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
      measure();

      if (reducedMotion) {
        for (const reel of SLOT_REELS) {
          const m = motion.current[reel];
          m.phase = 'stopped';
          m.pos = restPos(res.digits[reel]);
        }
        setStopped({ hundreds: true, tens: true, ones: true });
        paint();
        finish();
        return;
      }

      setSpinning(true);
      setStopped({ hundreds: false, tens: false, ones: false });
      for (const reel of SLOT_REELS) {
        const m = motion.current[reel];
        m.phase = 'spinning';
        if (m.pos < 10 || m.pos > 50) m.pos = restPos(Math.round(m.pos) % 10);
      }
      stopLoop();
      frame.current = requestAnimationFrame((now) => tickRef.current(now));
      startSpinTicks();

      const stops = slotStopTimes(res.value);
      for (const reel of SLOT_REELS) {
        timers.current.push(
          window.setTimeout(() => {
            const m = motion.current[reel];
            const digit = res.digits[reel];
            // Settle forward onto the target digit a few digits ahead.
            let to = Math.ceil(m.pos) + SETTLE_DIGITS;
            while (((to % 10) + 10) % 10 !== digit) to += 1;
            m.from = m.pos;
            m.to = to;
            m.startedAt = performance.now();
            m.phase = 'settling';
            if (frame.current === null) frame.current = requestAnimationFrame((now) => tickRef.current(now));
            buzzTick(vibrate);
            timers.current.push(
              window.setTimeout(() => {
                m.phase = 'stopped';
                // Bring it back to the middle copy so the strip never runs out.
                m.pos = restPos(digit);
                paint();
                setStopped((s) => ({ ...s, [reel]: true }));
              }, SLOT_SETTLE_MS)
            );
          }, stops[reel])
        );
      }
      timers.current.push(window.setTimeout(finish, stops.hundreds + SLOT_SETTLE_MS));
    },
    [finish, onBusyChange, paint, random, reducedMotion, vibrate, startSpinTicks]
  );

  const pullRef = useRef(pull);
  useEffect(() => {
    pullRef.current = pull;
  }, [pull]);
  const lastSignal = useRef(rollSignal);
  useEffect(() => {
    if (rollSignal === lastSignal.current) return;
    lastSignal.current = rollSignal;
    pullRef.current(shakeSignal);
  }, [rollSignal, shakeSignal]);

  /** Tap the cabinet while spinning: settle every reel on the result now. */
  const settleEarly = () => {
    const res = current.current;
    if (!busy.current || !res || reducedMotion) return;
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    stopLoop();
    for (const reel of SLOT_REELS) {
      const m = motion.current[reel];
      m.phase = 'stopped';
      m.pos = restPos(res.digits[reel]);
    }
    setStopped({ hundreds: true, tens: true, ones: true });
    paint();
    buzzTick(vibrate);
    finish();
  };

  const jackpot = landed && result?.value === 100;
  const shownValue = landed && result ? result.value : null;

  return (
    <div className={'slot-machine' + (jackpot ? ' is-jackpot' : '') + (spinning ? ' is-spinning' : '')}>
      <div className="slot-stage">
        <div
          className={'slot-cabinet' + (reducedMotion ? ' is-still' : '') + (spinning ? ' is-tappable' : '')}
          aria-hidden="true"
          onClick={settleEarly}
        >
          <MarqueeLights />
          <div className="slot-window">
            {SLOT_REELS.map((reel) => (
              <div key={reel} className={'slot-reel' + (stopped[reel] ? '' : ' is-moving')}>
                <div
                  className="slot-strip"
                  ref={(el) => {
                    strips.current[reel] = el;
                  }}
                >
                  {STRIP.map((d, i) => (
                    <span key={i} className="slot-digit">
                      {d}
                    </span>
                  ))}
                </div>
              </div>
            ))}
            <span className="slot-payline" />
          </div>
          <MarqueeLights bottom />
        </div>
        <SlotLever disabled={spinning} reducedMotion={reducedMotion} onPull={() => pull(false)} />
      </div>
      <div className="slot-readout" aria-live="polite">
        {shownValue !== null && <p className={'slot-result' + (jackpot ? ' is-jackpot' : '')}>{shownValue}</p>}
        {jackpot && <p className="slot-jackpot-text">Jackpot!</p>}
        {result === null && <p className="muted">Pull the lever to roll</p>}
        {result !== null && !landed && <p className="muted">&nbsp;</p>}
      </div>
    </div>
  );
}

const LIGHT_COUNT = 9;

/** A row of marquee bulbs along the top or bottom of the cabinet. */
function MarqueeLights({ bottom = false }: { bottom?: boolean }) {
  return (
    <span className={'slot-lights' + (bottom ? ' is-bottom' : '')}>
      {Array.from({ length: LIGHT_COUNT }, (_, i) => (
        <span key={i} className="slot-light" style={{ '--slot-light-i': bottom ? LIGHT_COUNT - 1 - i : i } as CSSProperties} />
      ))}
    </span>
  );
}

const LEVER_TRAVEL = 84;

/** The pull lever: drag the knob down, tap it, or press Space or Enter. */
function SlotLever({ disabled, reducedMotion, onPull }: { disabled: boolean; reducedMotion: boolean; onPull: () => void }) {
  const [offset, setOffset] = useState(0);
  const [springing, setSpringing] = useState(false);
  const drag = useRef<{ id: number; startY: number; moved: boolean; progress: number; max: number } | null>(null);
  const timers = useRef<number[]>([]);
  const disabledRef = useRef(disabled);
  useEffect(() => {
    disabledRef.current = disabled;
  }, [disabled]);

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  const springBack = () => {
    setSpringing(true);
    setOffset(0);
    timers.current.push(window.setTimeout(() => setSpringing(false), 380));
  };

  /** A tap, click or key press: a quick pull down and spring back, then the roll. */
  const tapPull = () => {
    if (disabledRef.current) return;
    if (reducedMotion) {
      onPull();
      return;
    }
    setSpringing(false);
    setOffset(LEVER_TRAVEL);
    timers.current.push(
      window.setTimeout(() => {
        springBack();
        onPull();
      }, 160)
    );
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, startY: e.clientY, moved: false, progress: 0, max: 0 };
    setSpringing(false);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.startY;
    if (Math.abs(dy) > 6) d.moved = true;
    d.progress = Math.max(0, Math.min(1, dy / LEVER_TRAVEL));
    d.max = Math.max(d.max, d.progress);
    if (d.moved) setOffset(d.progress * LEVER_TRAVEL);
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) {
      tapPull();
      return;
    }
    const pulled = leverPulled(d.max);
    springBack();
    if (pulled && !disabledRef.current) onPull();
  };

  const onPointerCancel = () => {
    if (!drag.current) return;
    drag.current = null;
    springBack();
  };

  return (
    <button
      type="button"
      className={'slot-lever' + (springing ? ' is-springing' : '') + (offset >= LEVER_TRAVEL * LEVER_THRESHOLD ? ' is-pulled' : '')}
      aria-label="Pull the lever to roll"
      aria-disabled={disabled}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          if (!e.repeat) tapPull();
        }
      }}
      onClick={(e) => {
        // Pointer taps are handled on pointer up; a click with no pointer (assistive tech) pulls too.
        if (e.detail === 0) tapPull();
      }}
    >
      <span className="slot-lever-track" aria-hidden="true" />
      <span className="slot-lever-arm" style={{ transform: 'translateY(' + offset + 'px)' }} aria-hidden="true">
        <span className="slot-lever-knob" />
        <span className="slot-lever-rod" />
      </span>
      <span className="slot-lever-base" aria-hidden="true" />
    </button>
  );
}
