import { useState } from 'react';
import { BASES, bitLength, displayBase, formatBase, isBaseId, parseBase, wordRows, type BaseId } from '../../lib/bases';
import type { CalculatorProps } from '../types';
import { CopyButton, TextField } from '../ui';
import { setInputs } from './shared';

const PLACEHOLDERS: Record<BaseId, string> = { dec: '255', bin: '1111 1111', hex: 'FF', oct: '377' };

/** Decimal, binary, hexadecimal and octal, kept in step: type in any one and the others update. */
export function BaseConversionCalculator({ data, update, award, showToast }: CalculatorProps) {
  const saved = data.inputs.bases ?? {};
  const from: BaseId = isBaseId(saved.from) ? saved.from : 'dec';
  const typed = saved.value ?? '';
  const parsed = parseBase(typed, from);
  const value = parsed?.ok ? parsed.value : null;

  // The field being typed in keeps exactly what was typed; the others show the converted value.
  const [editing, setEditing] = useState<BaseId | null>(null);
  const shown = (base: BaseId) => {
    if (base === from && (editing === base || value === null)) return typed;
    return value === null ? '' : displayBase(value, base);
  };

  const words = value === null ? [] : wordRows(value);

  return (
    <>
      <div className="card base-fields">
        {BASES.map((b) => (
          <div key={b.id} className="base-row" onFocus={() => setEditing(b.id)} onBlur={() => setEditing(null)}>
            <TextField
              label={`${b.name} (${b.short}, base ${b.radix})`}
              placeholder={parsed === null ? PLACEHOLDERS[b.id] : undefined}
              numeric={b.id !== 'hex'}
              maxLength={160}
              value={shown(b.id)}
              onChange={(text) => {
                setInputs(update, 'bases', { from: b.id, value: text });
                if (parseBase(text, b.id)?.ok) award('first-calc');
              }}
            />
            <CopyButton text={value === null ? '' : formatBase(value, b.id)} showToast={showToast} label={`Copy ${b.name.toLowerCase()}`} />
          </div>
        ))}
        <p className="muted small">Spaces, underscores and the 0b, 0x and 0o prefixes are fine. Binary shows in 4-bit groups.</p>
      </div>
      <div className="results" aria-live="polite">
        {parsed === null && <p className="muted small">Type a number in any base to convert it.</p>}
        {parsed?.ok === false && (
          <p className="hp-form-error" role="alert">
            {parsed.error}
          </p>
        )}
        {value !== null && (
          <>
            <div className="card out-card">
              <h3 className="card-title">Grouped and prefixed</h3>
              <div className="out-row is-wide">
                <span className="out-label">Binary</span>
                <span className="out-value">{displayBase(value, 'bin')}</span>
              </div>
              <div className="out-row">
                <span className="out-label">Bits</span>
                <span className="out-value">{bitLength(value)}</span>
              </div>
              {BASES.filter((b) => b.prefix).map((b) => (
                <div key={b.id} className="out-row is-wide">
                  <span className="out-label">{b.short} with prefix</span>
                  <span className="out-value">
                    {value < 0n ? '−' : ''}
                    {b.prefix}
                    {formatBase(value, b.id).replace('-', '')}
                  </span>
                </div>
              ))}
            </div>
            <div className="card out-card">
              <h3 className="card-title">As a fixed-width word</h3>
              {words.map((w) => (
                <div key={w.bits} className="out-row is-wide word-row">
                  <span className="out-label">{w.bits}-bit</span>
                  {w.pattern === null ? (
                    <span className="out-value muted">Doesn&apos;t fit</span>
                  ) : (
                    <>
                      <span className="out-value word-bits">{w.pattern}</span>
                      <span className="word-readings">
                        Unsigned {w.unsigned} · Signed {w.signed}
                      </span>
                    </>
                  )}
                </div>
              ))}
              <p className="muted small">Negative values are stored as two&apos;s complement.</p>
            </div>
          </>
        )}
      </div>
    </>
  );
}
