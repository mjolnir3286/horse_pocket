import { Check, Phone } from 'lucide-react';
import { fingerprint } from '../lib/exchange';

interface KeyPickerProps {
  p: number;
  g: number;
  /** Bob's real public number and the one a middleperson swapped in. */
  real: number;
  fake: number;
  /** The fingerprint Bob gave you on another channel. */
  verified: string;
  /** Show the fake first. */
  swap: boolean;
  done: boolean;
  onPick: (isReal: boolean) => void;
}

/** Two public keys arrive, both claiming to be Bob's. Accept the one whose fingerprint matches. */
export function KeyPicker({ p, g, real, fake, verified, swap, done, onPick }: KeyPickerProps) {
  const keys = swap ? [fake, real] : [real, fake];
  return (
    <div className="key-picker">
      <p className="match-line small">
        <Phone size={15} aria-hidden="true" /> Bob read you his fingerprint on a call: <strong className="mono">{verified}</strong>
      </p>
      {keys.map((k, i) => (
        <div className={'card key-card' + (done && k === real ? ' is-accepted' : '')} key={i}>
          <div className="key-text">
            <span className="file-tab">Key {i + 1} · from “Bob”</span>
            <span className="mono">
              B = {k} · fingerprint {fingerprint(p, g, k)}
            </span>
          </div>
          {!done && (
            <button type="button" className="secondary-btn" onClick={() => onPick(k === real)}>
              <Check size={16} aria-hidden="true" /> Accept
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
