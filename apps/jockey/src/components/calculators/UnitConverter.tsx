import { useState } from 'react';
import {
  CONVERTER_CATEGORIES,
  convertedIn,
  converterUnits,
  defaultMode,
  inputPrefix,
  isConverterCategory,
  isConverterUnit,
  isMode,
  parseConverted,
  type ConverterCategory,
} from '../../lib/convert';
import type { CalculatorProps } from '../types';
import { Chips, CopyButton, SelectField } from '../ui';
import { setInputs } from './shared';

const CATEGORY_OPTIONS = CONVERTER_CATEGORIES.map((c) => ({ value: c.id, label: c.label }));

const HINTS: Partial<Record<ConverterCategory, string>> = {
  cooking: 'US customary measures. Volume to volume only.',
  data: 'KB, MB, GB and TB are decimal (1 KB = 1000 bytes). KiB, MiB, GiB and TiB are binary (1 KiB = 1024 bytes).',
  time: 'A year is 365 days.',
  fuel: 'L/100 km goes down as the others go up.',
};

/**
 * Unit Converter: pick a category, type in any unit, and the others update, each with a copy button.
 * Speed Conversion moved here as the Speed category, with its Travel and Data transfer modes.
 */
export function UnitConverter({ data, update, award, showToast }: CalculatorProps) {
  const saved = data.inputs.converter ?? {};
  const category: ConverterCategory = isConverterCategory(saved.category) ? saved.category : 'length';
  const def = CONVERTER_CATEGORIES.find((c) => c.id === category)!;
  const mode = isMode(category, saved[`${category}Mode`]) ? saved[`${category}Mode`] : defaultMode(category);
  const units = converterUnits(category, mode);
  const prefix = inputPrefix(category, mode);
  const from = isConverterUnit(category, mode, saved[`${prefix}From`]) ? saved[`${prefix}From`] : units[0].value;
  const typed = saved[`${prefix}Value`] ?? '';
  const parsed = parseConverted(typed, category, mode, from);
  const base = parsed?.ok ? parsed.base : null;
  const signed = category === 'temperature';

  // The field being typed in keeps exactly what was typed; the others show the converted value.
  const [editing, setEditing] = useState<string | null>(null);
  const shown = (unit: string) => {
    if (unit === from && (editing === unit || base === null)) return typed;
    const x = units.find((y) => y.value === unit)!;
    return base === null ? '' : convertedIn(base, category, mode, x);
  };

  const setTyped = (unit: string, value: string) => {
    setInputs(update, 'converter', { [`${prefix}From`]: unit, [`${prefix}Value`]: value });
    if (parseConverted(value, category, mode, unit)?.ok) award('first-calc');
  };

  return (
    <>
      <div className="card form-grid">
        <SelectField label="Category" value={category} options={CATEGORY_OPTIONS} onChange={(v) => setInputs(update, 'converter', { category: v })} />
      </div>
      {def.modes && (
        <Chips label={`${def.label} type`} items={def.modes} active={mode} onPick={(id) => setInputs(update, 'converter', { [`${category}Mode`]: id })} />
      )}
      <div className="card base-fields">
        {units.map((x, i) => {
          const heading = x.group && x.group !== units[i - 1]?.group ? x.group : null;
          const value = shown(x.value);
          const negative = value.startsWith('-');
          return (
            <div key={x.value}>
              {heading && <h3 className="unit-group">{heading}</h3>}
              <div className="base-row" onFocus={() => setEditing(x.value)} onBlur={() => setEditing(null)}>
                <div className="hp-field">
                  <label className="hp-field-label" htmlFor={`conv-${x.value}`}>
                    {x.name} ({x.label})
                  </label>
                  <input
                    id={`conv-${x.value}`}
                    className="hp-input"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={24}
                    value={value}
                    onChange={(e) => setTyped(x.value, e.target.value)}
                  />
                </div>
                {signed && (
                  <button
                    type="button"
                    className="secondary-btn sign-btn"
                    aria-label={`Change sign of ${x.label}`}
                    title="Change sign"
                    onClick={() => {
                      setInputs(update, 'converter', { [`${prefix}From`]: x.value, [`${prefix}Value`]: negative ? value.slice(1) : `-${value}` });
                    }}
                  >
                    ±
                  </button>
                )}
                <CopyButton text={base === null ? '' : `${convertedIn(base, category, mode, x)} ${x.label}`} showToast={showToast} label={`Copy ${x.label}`} />
              </div>
            </div>
          );
        })}
        {category === 'speed' && mode !== 'data' && <p className="muted small">Mach uses the sea-level standard, Mach 1 = 340.29 m/s.</p>}
        {category === 'speed' && mode === 'data' && (
          <p className="muted small">Kbps, Mbps and Gbps and KB, MB and GB are decimal (1 KB = 1000 bytes). KiB, MiB and GiB are binary (1 KiB = 1024 bytes).</p>
        )}
        {HINTS[category] && <p className="muted small">{HINTS[category]}</p>}
      </div>
      <div className="results" aria-live="polite">
        {parsed === null && <p className="muted small">{category === 'speed' ? 'Type a speed in any unit to convert it.' : 'Type a value in any unit to convert it.'}</p>}
        {parsed?.ok === false && (
          <p className="hp-form-error" role="alert">
            {parsed.error}
          </p>
        )}
      </div>
    </>
  );
}
