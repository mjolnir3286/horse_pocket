import { Plus, X } from 'lucide-react';
import {
  HOURLY_INCOME_CATEGORIES,
  INCOME_CATEGORIES,
  MAX_ROWS,
  NAME_MAX,
  PER_LABELS,
  TIMEFRAMES,
  TIMEFRAME_LABELS,
  newIncomeRow,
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
}

export default function IncomeView({ rows, onChange, display, onDisplayChange, total }: Props) {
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
              <button
                type="button"
                className="ghost-btn icon-btn"
                aria-label={`Delete income source ${i + 1}`}
                onClick={() => onChange(rows.filter((r) => r.id !== row.id))}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          );
        })}
        <div className="card-foot">
          <button
            type="button"
            className="secondary-btn"
            disabled={rows.length >= MAX_ROWS}
            onClick={() => onChange([...rows, newIncomeRow()])}
          >
            <Plus size={16} aria-hidden="true" /> Add income
          </button>
          <p className="total">
            Total <strong className="amount-positive">{formatCurrency(total)}</strong>{' '}
            <span className="muted small">/ {PER_LABELS[display]}</span>
          </p>
        </div>
      </div>
    </section>
  );
}
