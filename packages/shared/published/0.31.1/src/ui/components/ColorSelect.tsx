import { useId } from 'react';

export interface ColorOption {
  value: string;
  /** Name read by screen readers and shown in the open dropdown, such as "Teal". */
  label: string;
  /** CSS color or token for the dot, such as `#7c3aed` or `var(--tag-teal)`. Defaults to `value`. */
  color?: string;
}

export interface ColorSelectProps {
  value: string;
  options: readonly ColorOption[];
  onChange: (value: string) => void;
  /** Accessible name of the dropdown. Defaults to "Color". With `showLabel`, also the visible label text. */
  label?: string;
  /** Shows `label` as visible text before the dropdown, joined to it with `htmlFor`. */
  showLabel?: boolean;
  id?: string;
  className?: string;
  /**
   * Adds a "no color" choice with the value `''` and a dashed empty dot, labelled with this text
   * (Bleat's tags use "No color").
   */
  noneLabel?: string;
}

/**
 * Compact color dropdown (0.28.0, #417): a native `<select>` showing the chosen color as a dot, the same
 * control as Bleat's tag color picker and Stall's event color picker. A saved value outside `options`
 * stays selectable as "Current color", so editing doesn't silently change it.
 */
export function ColorSelect({ value, options, onChange, label = 'Color', showLabel = false, id, className, noneLabel }: ColorSelectProps) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const known = options.some((o) => o.value === value) || (noneLabel !== undefined && value === '');
  const list: readonly ColorOption[] = known ? options : [{ value, label: 'Current color', color: value }, ...options];
  const chosen = list.find((o) => o.value === value);
  const isNone = noneLabel !== undefined && value === '';
  const dotColor = isNone ? undefined : (chosen?.color ?? chosen?.value ?? value);
  return (
    <span className={`hp-color-select${className ? ` ${className}` : ''}`}>
      {showLabel && (
        <label className="hp-color-select-label" htmlFor={selectId}>
          {label}
        </label>
      )}
      <span className="hp-color-select-control">
        <span
          className={`hp-color-select-dot${isNone ? ' none' : ''}`}
          style={dotColor ? { background: dotColor } : undefined}
          aria-hidden="true"
        />
        <select
          id={selectId}
          className="hp-color-select-field"
          value={value}
          aria-label={showLabel ? undefined : label}
          onChange={(e) => onChange(e.target.value)}
        >
          {noneLabel !== undefined && <option value="">{noneLabel}</option>}
          {list.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </span>
    </span>
  );
}
