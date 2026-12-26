import type { Calc } from '../../lib/finance';
import { money } from '../../lib/finance';
import type { ShowToast } from '../types';
import { CopyButton, Row } from '../ui';

/** A result row with its own copy button. */
export function OutRow({ label, value, showToast }: { label: string; value: string; showToast: ShowToast }) {
  return (
    <div className="out-row finance-out">
      <span className="out-label">{label}</span>
      <span className="out-value">{value}</span>
      <CopyButton text={value} showToast={showToast} label={`Copy ${label.toLowerCase()}`} />
    </div>
  );
}

/** The main result, large, with a copy button. */
export function OutPrimary({ label, value, showToast }: { label: string; value: string; showToast: ShowToast }) {
  return (
    <div className="out-primary">
      <span className="out-label">{label}</span>
      <div className="out-primary-line">
        <strong className="out-big">{value}</strong>
        <CopyButton text={value} showToast={showToast} label={`Copy ${label.toLowerCase()}`} />
      </div>
    </div>
  );
}

export function MoneyRow({ label, value, showToast }: { label: string; value: number; showToast: ShowToast }) {
  return <OutRow label={label} value={money(value)} showToast={showToast} />;
}

/** The prompt, error, or nothing, for a result that isn't ready. */
export function Status<T>({ result, prompt }: { result: Calc<T>; prompt: string }) {
  if (result === null) return <p className="muted small">{prompt}</p>;
  if (!result.ok)
    return (
      <p className="hp-form-error" role="alert">
        {result.error}
      </p>
    );
  return null;
}

export { Row };
