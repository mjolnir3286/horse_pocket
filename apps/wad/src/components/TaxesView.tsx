import { Plus, X } from 'lucide-react';
import { MAX_ROWS, PER_LABELS, TAX_NAME_MAX, newId, type DisplayTimeframe, type TaxRow } from '../lib/data';
import { formatCurrency, taxAmount } from '../lib/money';
import { NumberField, PeriodSelect, ViewHead } from './fields';

interface Props {
  taxes: TaxRow[];
  onChange: (taxes: TaxRow[]) => void;
  display: DisplayTimeframe;
  onDisplayChange: (value: DisplayTimeframe) => void;
  income: number;
  total: number;
}

export default function TaxesView({ taxes, onChange, display, onDisplayChange, income, total }: Props) {
  const update = (id: string, changes: Partial<TaxRow>) => onChange(taxes.map((t) => (t.id === id ? { ...t, ...changes } : t)));

  return (
    <section className="view" aria-labelledby="taxes-title">
      <ViewHead id="taxes-title" title="Taxes">
        <PeriodSelect value={display} onChange={onDisplayChange} />
      </ViewHead>
      <div className="card">
        {taxes.length === 0 && <p className="muted empty">No taxes yet.</p>}
        {taxes.map((tax) => (
          <div key={tax.id} className="row-grid tax-row" role="group" aria-label={tax.name || 'Tax'}>
            <div className="row-name">
              <label htmlFor={`tax-name-${tax.id}`} className="visually-hidden">
                Tax name
              </label>
              <input
                id={`tax-name-${tax.id}`}
                type="text"
                value={tax.name}
                maxLength={TAX_NAME_MAX}
                placeholder="Tax name"
                onChange={(e) => update(tax.id, { name: e.target.value })}
              />
            </div>
            <div className="seg" role="group" aria-label="Dollars or percent">
              <button type="button" className={tax.mode === 'dollar' ? 'on' : ''} aria-pressed={tax.mode === 'dollar'} onClick={() => update(tax.id, { mode: 'dollar' })}>
                $
              </button>
              <button type="button" className={tax.mode === 'percent' ? 'on' : ''} aria-pressed={tax.mode === 'percent'} onClick={() => update(tax.id, { mode: 'percent' })}>
                %
              </button>
            </div>
            <NumberField
              id={`tax-val-${tax.id}`}
              label="Value"
              hideLabel
              prefix={tax.mode === 'dollar' ? '$' : '%'}
              max={tax.mode === 'percent' ? 100 : undefined}
              step={tax.mode === 'percent' ? '0.1' : '0.01'}
              value={tax.value}
              onChange={(value) => update(tax.id, { value })}
            />
            {tax.mode === 'percent' && income > 0 ? (
              <span className="muted small row-note">{formatCurrency(taxAmount(tax, income))}</span>
            ) : (
              <span />
            )}
            <button
              type="button"
              className="ghost-btn icon-btn"
              aria-label={`Delete ${tax.name || 'tax'}`}
              onClick={() => onChange(taxes.filter((t) => t.id !== tax.id))}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ))}
        <div className="card-foot">
          <button
            type="button"
            className="secondary-btn"
            disabled={taxes.length >= MAX_ROWS}
            onClick={() => onChange([...taxes, { id: newId(), name: 'New tax', mode: 'dollar', value: 0 }])}
          >
            <Plus size={16} aria-hidden="true" /> Add tax
          </button>
          <p className="total">
            Total <strong className="amount-negative">{formatCurrency(total)}</strong>{' '}
            <span className="muted small">/ {PER_LABELS[display]}</span>
          </p>
        </div>
      </div>
    </section>
  );
}
