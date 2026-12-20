import { Minus, Plus } from 'lucide-react';
import { ALPHABET } from '../lib/cipher';

const STEP = 360 / 26;

interface ShiftWheelProps {
  shift: number;
  onChange: (shift: number) => void;
  label: string;
}

/**
 * The shift wheel: the outer ring is the intercept's letters, the inner ring turns to show what
 * each one reads as. Big minus and plus buttons turn it one step; the slider jumps.
 */
export function ShiftWheel({ shift, onChange, label }: ShiftWheelProps) {
  const set = (n: number) => onChange(((n % 26) + 26) % 26);
  return (
    <div className="shift-wheel">
      <svg viewBox="0 0 220 220" className="wheel-svg" role="img" aria-label={'Shift wheel set to ' + shift}>
        <circle cx="110" cy="110" r="106" className="wheel-outer" />
        <circle cx="110" cy="110" r="78" className="wheel-inner" />
        <circle cx="110" cy="110" r="44" className="wheel-hub" />
        <path d="M110 2 l7 12 h-14 z" className="wheel-pointer" />
        {[...ALPHABET].map((c, i) => (
          <text key={'o' + c} className="wheel-letter outer" transform={'rotate(' + i * STEP + ' 110 110)'} x="110" y="26" textAnchor="middle">
            {c}
          </text>
        ))}
        <g className="wheel-rotor" style={{ transform: 'rotate(' + shift * STEP + 'deg)' }}>
          {[...ALPHABET].map((c, i) => (
            <text key={'i' + c} className="wheel-letter inner" transform={'rotate(' + i * STEP + ' 110 110)'} x="110" y="54" textAnchor="middle">
              {c}
            </text>
          ))}
        </g>
        <text x="110" y="118" textAnchor="middle" className="wheel-value">
          {shift}
        </text>
      </svg>
      <div className="stepper" role="group" aria-label={label}>
        <button type="button" className="step-btn" aria-label="Turn back one" onClick={() => set(shift - 1)}>
          <Minus size={22} aria-hidden="true" />
        </button>
        <input
          type="range"
          min={0}
          max={25}
          value={shift}
          aria-label="Shift"
          className="shift-range"
          onChange={(e) => set(Number(e.target.value))}
        />
        <button type="button" className="step-btn" aria-label="Turn forward one" onClick={() => set(shift + 1)}>
          <Plus size={22} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
