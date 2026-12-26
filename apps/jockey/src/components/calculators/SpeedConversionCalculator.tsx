import { useState } from 'react';
import { isSpeedMode, isSpeedUnit, parseSpeed, speedIn, speedUnits, type SpeedMode } from '../../lib/speed';
import type { CalculatorProps } from '../types';
import { Chips, CopyButton } from '../ui';
import { setInputs } from './shared';

const MODES: readonly { id: SpeedMode; label: string }[] = [
  { id: 'travel', label: 'Travel' },
  { id: 'data', label: 'Data transfer' },
];

/** Travel speeds and data transfer rates, kept in step: type in any unit and the others update. */
export function SpeedConversionCalculator({ data, update, award, showToast }: CalculatorProps) {
  const saved = data.inputs.speed ?? {};
  const mode: SpeedMode = isSpeedMode(saved.mode) ? saved.mode : 'travel';
  const units = speedUnits(mode);
  const from = isSpeedUnit(mode, saved[`${mode}From`]) ? saved[`${mode}From`] : units[0].value;
  const typed = saved[`${mode}Value`] ?? '';
  const parsed = parseSpeed(typed, mode, from);
  const base = parsed?.ok ? parsed.base : null;

  // The field being typed in keeps exactly what was typed; the others show the converted value.
  const [editing, setEditing] = useState<string | null>(null);
  const shown = (unit: string) => {
    if (unit === from && (editing === unit || base === null)) return typed;
    const u = units.find((x) => x.value === unit)!;
    return base === null ? '' : speedIn(base, u);
  };

  return (
    <>
      <Chips label="Speed type" items={MODES} active={mode} onPick={(id) => setInputs(update, 'speed', { mode: id })} />
      <div className="card base-fields">
        {units.map((u) => (
          <div key={u.value} className="base-row" onFocus={() => setEditing(u.value)} onBlur={() => setEditing(null)}>
            <div className="hp-field">
              <label className="hp-field-label" htmlFor={`speed-${u.value}`}>
                {u.name} ({u.label})
              </label>
              <input
                id={`speed-${u.value}`}
                className="hp-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                maxLength={24}
                value={shown(u.value)}
                onChange={(e) => {
                  setInputs(update, 'speed', { [`${mode}From`]: u.value, [`${mode}Value`]: e.target.value });
                  if (parseSpeed(e.target.value, mode, u.value)?.ok) award('first-calc');
                }}
              />
            </div>
            <CopyButton text={base === null ? '' : `${speedIn(base, u)} ${u.label}`} showToast={showToast} label={`Copy ${u.label}`} />
          </div>
        ))}
        {mode === 'travel' ? (
          <p className="muted small">Mach uses the sea-level standard, Mach 1 = 340.29 m/s.</p>
        ) : (
          <p className="muted small">Kbps, Mbps and Gbps and KB, MB and GB are decimal (1 KB = 1000 bytes). KiB, MiB and GiB are binary (1 KiB = 1024 bytes).</p>
        )}
      </div>
      <div className="results" aria-live="polite">
        {parsed === null && <p className="muted small">Type a speed in any unit to convert it.</p>}
        {parsed?.ok === false && (
          <p className="hp-form-error" role="alert">
            {parsed.error}
          </p>
        )}
      </div>
    </>
  );
}
