import { RotateCcw, X } from 'lucide-react';
import { modPow } from '../lib/exchange';

interface PowerDialProps {
  /** The number being multiplied, mod p. */
  base: number;
  p: number;
  count: number;
  onStep: () => void;
  onReset: () => void;
  label: string;
}

/** Multiply by a public number one step at a time, mod p, with the running power shown. */
export function PowerDial({ base, p, count, onStep, onReset, label }: PowerDialProps) {
  const value = modPow(base, count, p);
  return (
    <div className="power-dial" role="group" aria-label={label}>
      <p className="power-value mono" aria-live="polite">
        {base}
        <sup>{count}</sup> mod {p} = <strong>{value}</strong>
      </p>
      <div className="power-actions">
        <button type="button" className="secondary-btn" onClick={onStep}>
          <X size={16} aria-hidden="true" /> {base}
        </button>
        <button type="button" className="ghost-btn" onClick={onReset} disabled={count === 0}>
          <RotateCcw size={16} aria-hidden="true" /> Start over
        </button>
      </div>
    </div>
  );
}
