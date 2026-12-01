import type { ReactNode } from 'react';
import { DISPLAY_TIMEFRAMES, TIMEFRAME_LABELS, type DisplayTimeframe } from '../lib/data';
import { parseNumber } from '../lib/money';

interface NumberFieldProps {
  id?: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  prefix?: string;
  step?: string;
  max?: number;
  hideLabel?: boolean;
  className?: string;
}

/** A labelled non-negative number input with an optional "$" or "%" mark. */
export function NumberField({ id, label, value, onChange, prefix, step = '0.01', max, hideLabel, className = '' }: NumberFieldProps) {
  return (
    <div className={`num-field ${className}`}>
      <label htmlFor={id} className={hideLabel ? 'visually-hidden' : 'field-label'}>
        {label}
      </label>
      <div className="num-wrap">
        {prefix && (
          <span className="num-prefix" aria-hidden="true">
            {prefix}
          </span>
        )}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min="0"
          max={max}
          step={step}
          value={value || ''}
          placeholder="0"
          className={prefix ? 'has-prefix' : undefined}
          onChange={(e) => onChange(parseNumber(e.target.value, max))}
        />
      </div>
    </div>
  );
}

interface SelectFieldProps<T extends string> {
  id?: string;
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  hideLabel?: boolean;
  className?: string;
}

export function SelectField<T extends string>({ id, label, value, options, onChange, hideLabel, className = '' }: SelectFieldProps<T>) {
  return (
    <div className={`num-field ${className}`}>
      <label htmlFor={id} className={hideLabel ? 'visually-hidden' : 'field-label'}>
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

const PERIOD_OPTIONS = DISPLAY_TIMEFRAMES.map((value) => ({ value, label: TIMEFRAME_LABELS[value] }));

/** The "Per" selector that sets the display period for the whole budget. */
export function PeriodSelect({ value, onChange }: { value: DisplayTimeframe; onChange: (value: DisplayTimeframe) => void }) {
  return (
    <div className="period-select">
      <label htmlFor="display-period" className="muted small">
        Per
      </label>
      <select id="display-period" value={value} onChange={(e) => onChange(e.target.value as DisplayTimeframe)}>
        {PERIOD_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

interface ViewHeadProps {
  id: string;
  title: string;
  children?: ReactNode;
}

export function ViewHead({ id, title, children }: ViewHeadProps) {
  return (
    <div className="view-head">
      <h2 id={id} className="view-title">
        {title}
      </h2>
      {children}
    </div>
  );
}
