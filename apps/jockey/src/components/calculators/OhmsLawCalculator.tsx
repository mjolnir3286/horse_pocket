import { QUANTITIES, QUANTITY_INFO, showQuantity, solveOhms, typeQuantity, unitOf, type Quantity } from '../../lib/ohms';
import type { CalculatorProps } from '../types';
import { CopyButton } from '../ui';
import { setInputs } from './shared';

/** Ohm's Law and Power: type any two of V, I, R and P, and the other two are solved. */
export function OhmsLawCalculator({ data, update, award, showToast }: CalculatorProps) {
  const saved = data.inputs.ohms ?? {};
  const result = solveOhms(saved);
  const inputs: readonly Quantity[] = result.status === 'empty' ? [] : result.inputs;
  const solved = result.status === 'ok' ? result.solved : [];

  return (
    <>
      <div className="card ohm-fields">
        {QUANTITIES.map((q) => {
          const info = QUANTITY_INFO[q];
          const unit = unitOf(q, saved[`${q}Unit`]);
          const out = solved.find((s) => s.q === q);
          const isInput = inputs.includes(q);
          const role = isInput ? 'Input' : out ? 'Solved' : '';
          const value = out ? showQuantity(q, out.base, unit.value).replace(` ${unit.label}`, '') : (saved[q] ?? '');
          const copy = out ? showQuantity(q, out.base, unit.value) : isInput && value.trim() ? `${value.trim()} ${unit.label}` : '';
          return (
            <div key={q} className={`ohm-row${out ? ' is-solved' : ''}`}>
              <div className="hp-field ohm-value">
                <label className="hp-field-label" htmlFor={`ohm-${q}`}>
                  {info.name} ({info.symbol}){role && <span className={`role-tag${out ? ' is-solved' : ''}`}>{role}</span>}
                </label>
                <input
                  id={`ohm-${q}`}
                  className="hp-input"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  maxLength={24}
                  value={value}
                  onChange={(e) => {
                    const next = typeQuantity(saved, q, e.target.value);
                    setInputs(update, 'ohms', next);
                    if (solveOhms(next).status === 'ok') award('first-calc');
                  }}
                />
              </div>
              <div className="hp-field ohm-unit">
                <label className="hp-field-label" htmlFor={`ohm-${q}-unit`}>
                  Unit
                </label>
                <select
                  id={`ohm-${q}-unit`}
                  className="hp-input"
                  value={unit.value}
                  onChange={(e) => setInputs(update, 'ohms', { [`${q}Unit`]: e.target.value })}
                >
                  {info.units.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>
              <CopyButton text={copy} showToast={showToast} label={`Copy ${info.name.toLowerCase()}`} />
            </div>
          );
        })}
        <p className="muted small">Enter any two. Typing a third replaces the oldest one.</p>
      </div>
      <div className="results" aria-live="polite">
        {result.status === 'empty' && <p className="muted small">Enter any two of voltage, current, resistance and power.</p>}
        {result.status === 'waiting' && <p className="muted small">Enter one more value to solve the other two.</p>}
        {result.status === 'error' && (
          <p className="hp-form-error" role="alert">
            {result.error}
          </p>
        )}
        {result.status === 'ok' && (
          <div className="card out-card">
            <h3 className="card-title">Formulas used</h3>
            {result.solved.map((s) => (
              <div key={s.q} className="out-row">
                <span className="out-label">{QUANTITY_INFO[s.q].name}</span>
                <span className="out-value">{s.formula}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
