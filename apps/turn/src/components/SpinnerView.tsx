import { useCallback, useEffect, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import { randomIndex } from '@hp/shared';
import { MIN_ENTRIES, buildSlices, pickSpin, spinRotation, type SpinDirection } from '../lib/spinner';
import { Wheel } from './Wheel';

export type SpinSource = 'button' | 'swipe';
import { buzz } from '../lib/buzz';

/** How long a spin takes. It starts fast and eases to a stop (`.wheel-disc` in app.css). */
export const SPIN_MS = 4200;

export interface SpinnerViewProps {
  entries: readonly string[];
  reducedMotion: boolean;
  onEdit: () => void;
  /** Called when the wheel stops on a winner, with what started the spin. */
  onSpun: (source: SpinSource) => void;
  /** The menu setting: vibrate when the spin lands. */
  vibrate: boolean;
}

interface Spin {
  rotation: number;
  spinning: boolean;
  entry: number | null;
  slice: number | null;
}

const AT_REST: Spin = { rotation: 0, spinning: false, entry: null, slice: null };

/** Spinner (#158): only the wheel, Spin, and a pencil Edit button beside Spin (#404). */
export function SpinnerView({ entries, reducedMotion, onEdit, onSpun, vibrate }: SpinnerViewProps) {
  const [spin, setSpin] = useState<Spin>(AT_REST);
  const [landed, setLanded] = useState(false);
  const ready = entries.length >= MIN_ENTRIES;
  const listKey = entries.join('\u0000');

  // A changed list starts again from the top, with no winner shown.
  const [shownKey, setShownKey] = useState(listKey);
  if (shownKey !== listKey) {
    setShownKey(listKey);
    setSpin(AT_REST);
    setLanded(false);
  }

  const source = useRef<SpinSource>('button');
  const stop = useCallback(() => {
    setSpin((current) => ({ ...current, spinning: false }));
    setLanded(true);
    buzz(vibrate);
    onSpun(source.current);
  }, [onSpun, vibrate]);

  const start = (direction: SpinDirection = 'clockwise', from: SpinSource = 'button') => {
    if (!ready || spin.spinning) return;
    source.current = from;
    // The winner is picked first, then the wheel is turned to land on one of its slices.
    const pick = pickSpin(entries.length, randomIndex);
    const rotation = spinRotation(spin.rotation, pick.slice, buildSlices(entries.length).length, pick.offset, undefined, direction);
    setLanded(false);
    setSpin({ rotation, spinning: !reducedMotion, entry: pick.entry, slice: pick.slice });
    if (reducedMotion) stop();
  };

  // If the transition never ends (the tab was hidden mid-spin), stop anyway.
  useEffect(() => {
    if (!spin.spinning) return;
    const timer = window.setTimeout(stop, SPIN_MS + 400);
    return () => window.clearTimeout(timer);
  }, [spin.spinning, spin.rotation, stop]);

  const winner = landed && spin.entry !== null ? entries[spin.entry] : null;

  return (
    <section className="view spinner" aria-labelledby="spinner-title">
      <h2 id="spinner-title" className="view-title">
        Spinner
      </h2>

      <Wheel
        entries={entries}
        rotation={spin.rotation}
        spinning={spin.spinning}
        spinMs={SPIN_MS}
        winningSlice={landed ? spin.slice : null}
        onStopped={() => {
          if (spin.spinning) stop();
        }}
        onSwipe={(direction) => start(direction, 'swipe')}
      />

      <p className="spin-result" aria-live="polite">
        {winner ? <strong>{winner}</strong> : '\u00a0'}
      </p>

      {/* Edit is a pencil icon beside Spin (#404), so the wheel gets the room the old header button took. */}
      <div className="spin-actions">
        <button type="button" className="primary-btn spin-btn" onClick={() => start()} disabled={!ready || spin.spinning}>
          Spin
        </button>
        <button
          type="button"
          className="secondary-btn icon-btn spin-edit-btn"
          aria-label="Edit spinner"
          title="Edit spinner"
          onClick={onEdit}
          disabled={spin.spinning}
        >
          <Pencil size={18} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
