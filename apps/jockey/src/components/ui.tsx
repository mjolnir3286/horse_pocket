import { useId, type ReactNode } from 'react';
import { Copy } from 'lucide-react';
import type { ShowToast } from './types';

export function TextField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  numeric?: boolean;
  unit?: string;
  placeholder?: string;
  maxLength?: number;
}) {
  const id = useId();
  return (
    <div className="hp-field">
      <label className="hp-field-label" htmlFor={id}>
        {props.label}
        {props.unit ? ` (${props.unit})` : ''}
      </label>
      <input
        id={id}
        className="hp-input"
        type="text"
        inputMode={props.numeric ? 'decimal' : 'text'}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        maxLength={props.maxLength ?? 80}
        placeholder={props.placeholder}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </div>
  );
}

export function SelectField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
}) {
  const id = useId();
  return (
    <div className="hp-field">
      <label className="hp-field-label" htmlFor={id}>
        {props.label}
      </label>
      <select id={id} className="hp-input" value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        {props.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** A signed angle typed as a positive number with a hemisphere button, since phone number pads have no minus. */
export function AngleField(props: { label: string; value: string; onChange: (value: string) => void; positive: string; negative: string }) {
  const id = useId();
  const negative = props.value.startsWith('-');
  const shown = negative ? props.value.slice(1) : props.value;
  return (
    <div className="hp-field">
      <label className="hp-field-label" htmlFor={id}>
        {props.label} (°)
      </label>
      <div className="angle-row">
        <input
          id={id}
          className="hp-input"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          maxLength={14}
          value={shown}
          onChange={(e) => {
            const typed = e.target.value.replace(/−/g, '-').trim();
            const minus = typed.startsWith('-') ? true : negative;
            const digits = typed.replace(/^[+-]/, '');
            props.onChange((minus ? '-' : '') + digits);
          }}
        />
        <button
          type="button"
          className="secondary-btn hemi-btn"
          aria-label={`${props.label} hemisphere: ${negative ? props.negative : props.positive}. Tap to switch.`}
          onClick={() => props.onChange(negative ? shown : '-' + shown)}
        >
          {negative ? props.negative : props.positive}
        </button>
      </div>
    </div>
  );
}

async function copyText(text: string, showToast: ShowToast) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('Copied.');
  } catch {
    showToast("Couldn't copy.");
  }
}

export function CopyButton({ text, showToast, label = 'Copy result' }: { text: string; showToast: ShowToast; label?: string }) {
  return (
    <button type="button" className="ghost-btn icon-btn" aria-label={label} title={label} onClick={() => void copyText(text, showToast)}>
      <Copy size={16} aria-hidden="true" />
    </button>
  );
}

export function Row({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`out-row${wide ? ' is-wide' : ''}`}>
      <span className="out-label">{label}</span>
      <span className="out-value">{children}</span>
    </div>
  );
}

export function Chips<T extends string>(props: {
  label: string;
  items: readonly { id: T; label: string }[];
  active: T | null;
  onPick: (id: T) => void;
  wrap?: boolean;
}) {
  return (
    <div className={props.wrap ? 'chip-row is-wrap' : 'chip-row'} role="group" aria-label={props.label}>
      {props.items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`chip${item.id === props.active ? ' active' : ''}`}
          aria-pressed={item.id === props.active}
          onClick={() => props.onPick(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
