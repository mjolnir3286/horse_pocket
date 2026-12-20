import type { CSSProperties } from 'react';
import { Minus, Plus } from 'lucide-react';
import { ALPHABET } from '../lib/cipher';

interface WheelBankProps {
  wheels: readonly number[];
  onChange: (index: number, value: number) => void;
}

/** The wheel bank: one small shift dial per key letter, side by side in one row. Each wheel turns only its own letters. */
export function WheelBank({ wheels, onChange }: WheelBankProps) {
  return (
    <div className="wheel-bank" style={{ '--wheel-count': wheels.length } as CSSProperties}>
      {wheels.map((v, i) => (
        <div className={'bank-wheel wheel-' + (i % 7)} key={i} role="group" aria-label={'Wheel ' + (i + 1)}>
          <span className="bank-label" aria-hidden="true">
            {i + 1}
          </span>
          <button type="button" className="step-btn" aria-label={'Turn wheel ' + (i + 1) + ' forward'} onClick={() => onChange(i, (v + 1) % 26)}>
            <Plus size={20} aria-hidden="true" />
          </button>
          <span className="bank-letter" aria-live="polite">
            {ALPHABET[v]}
          </span>
          <button type="button" className="step-btn" aria-label={'Turn wheel ' + (i + 1) + ' back'} onClick={() => onChange(i, (v + 25) % 26)}>
            <Minus size={20} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
