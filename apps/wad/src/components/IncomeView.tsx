import { useEffect } from 'react';
import { TrashDeleteButton } from '@hp/shared';
import {
  HOURLY_INCOME_CATEGORIES,
  INCOME_CATEGORIES,
  NAME_MAX,
  PER_LABELS,
  TIMEFRAMES,
  TIMEFRAME_LABELS,
  type DisplayTimeframe,
  type IncomeCategory,
  type IncomeRow,
  type Timeframe,
} from '../lib/data';
import { formatCurrency, parseNumber } from '../lib/money';
import { NumberField, PeriodSelect, SelectField, ViewHead } from './fields';

const CATEGORY_OPTIONS = INCOME_CATEGORIES.map((c) => ({ value: c, label: c }));
const ALL_TIMEFRAMES = TIMEFRAMES.map((t) => ({ value: t, label: TIMEFRAME_LABELS[t] }));
const NO_HOURLY = ALL_TIMEFRAMES.filter((o) => o.value !== 'hourly');

interface Props {
  rows: IncomeRow[];
  onChange: (rows: IncomeRow[]) => void;
  display: DisplayTimeframe;
  onDisplayChange: (value: DisplayTimeframe) => void;
  total: number;
  /** Id of a row just added from the + button, so its name field gets focus. */
  focusId?: string | null;
  /** Called when a row's delete button is tapped, before the row is removed. */
  onDelete?: (id: string) => void;
}

export default function IncomeView({ rows, onChange, display, onDisplayChange, total, focusId, onDelete }: Props) {
  // A row added from the + button: put the cursor in its name field so typing can start right away.
  useEffect(() => {
    if (!focusId) return;
    const input = document.getElementById(`inc-name-${focusId}`);
    if (!(input instanceof HTMLInputElement)) return;
    input.scrollIntoView({ block: 'center' });
    // Next frame, after the chooser sheet closes and hands focus back to the + button.
    const frame = requestAnimationFrame(() => {
      input.focus({ preventScroll: true });
      input.select();
    });
    return () => cancelAnimationFrame(frame);
  }, [focusId]);

  const update = (id: string, changes: Partial<IncomeRow>) =>
    onChange(
      rows.map((r) => {
        if (r.id !== id) return r;
        const next = { ...r, ...changes };
        if (!HOURLY_INCOME_CATEGORIES.has(next.category) && next.timeframe === 'hourly') next.timeframe = 'monthly';
        return next;
      })
    );

  return (
    <section className="view" aria-labelledby="income-title">
      <ViewHead id="income-title" title="Income">
        <PeriodSelect value={display} onChange={onDisplayChange} />
      </ViewHead>
      <div className="card">
        {rows.length === 0 && <p className="muted empty">No income sources yet.</p>}
        {rows.map((row, i) => {
          const hourlyOk = HOURLY_INCOME_CATEGORIES.has(row.category);
          return (
            <div key={row.id} className="row-grid income-row" role="group" aria-label={`Income source ${i + 1}`}>
              <div className="row-name">
                <label htmlFor={`inc-name-${row.id}`} className="visually-hidden">
                  Source name
                </label>
                <input
                  id={`inc-name-${row.id}`}
                  type="text"
                  value={row.name}
                  maxLength={NAME_MAX}
                  placeholder="Source name"
                  onChange={(e) => update(row.id, { name: e.target.value })}
                />
              </div>
              <SelectField
                id={`inc-cat-${row.id}`}
                label="Category"
                hideLabel
                value={row.category}
                options={CATEGORY_OPTIONS}
                onChange={(category: IncomeCategory) => update(row.id, { category })}
              />
              <NumberField
                id={`inc-amt-${row.id}`}
                label="Amount"
                hideLabel
                prefix="$"
                value={row.amount}
                onChange={(amount) => update(row.id, { amount })}
              />
              <SelectField
                id={`inc-tf-${row.id}`}
                label="Schedule"
                hideLabel
                value={row.timeframe}
                options={hourlyOk ? ALL_TIMEFRAMES : NO_HOURLY}
                onChange={(timeframe: Timeframe) => update(row.id, { timeframe })}
              />
              {row.timeframe === 'hourly' && (
                <div className="num-field hours">
                  <label htmlFor={`inc-hrs-${row.id}`} className="visually-hidden">
                    Hours per week
                  </label>
                  <input
                    id={`inc-hrs-${row.id}`}
                    type="number"
                    inputMode="decimal"
                    min="1"
                    max="168"
                    value={row.hoursPerWeek || ''}
                    placeholder="hrs/wk"
                    title="Hours per week"
                    onChange={(e) => update(row.id, { hoursPerWeek: parseNumber(e.target.value, 168) })}
                  />
                </div>
              )}
              <TrashDeleteButton
                className="row-delete"
                label={`Delete income source ${i + 1}`}
                onClick={() => {
                  onDelete?.(row.id);
                  onChange(rows.filter((r) => r.id !== row.id));
                }}
              />
            </div>
          );
        })}
        <div className="card-foot">
          <p className="total">
            Total <strong className="amount-positive">{formatCurrency(total)}</strong>{' '}
            <span className="muted small">/ {PER_LABELS[display]}</span>
          </p>
        </div>
      </div>
    </section>
  );
}
