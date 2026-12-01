import { Plus, X } from 'lucide-react';
import {
  CUSTOM_TYPE_PATTERN,
  EXPENSE_TYPES,
  MAX_ROWS,
  NAME_MAX,
  PER_LABELS,
  TYPE_MAX,
  newId,
  type DisplayTimeframe,
  type ExpenseRow,
} from '../lib/data';
import { formatCurrency } from '../lib/money';
import { NumberField, PeriodSelect, SelectField, ViewHead } from './fields';

const STANDARD_TYPES: readonly string[] = EXPENSE_TYPES.filter((t) => t !== 'Other');
const TYPE_OPTIONS = EXPENSE_TYPES.map((t) => ({ value: t as string, label: t }));

interface Props {
  expenses: ExpenseRow[];
  onChange: (expenses: ExpenseRow[]) => void;
  display: DisplayTimeframe;
  onDisplayChange: (value: DisplayTimeframe) => void;
  total: number;
}

export default function ExpensesView({ expenses, onChange, display, onDisplayChange, total }: Props) {
  const update = (id: string, changes: Partial<ExpenseRow>) =>
    onChange(expenses.map((e) => (e.id === id ? { ...e, ...changes } : e)));

  return (
    <section className="view" aria-labelledby="expenses-title">
      <ViewHead id="expenses-title" title="Expenses">
        <PeriodSelect value={display} onChange={onDisplayChange} />
      </ViewHead>
      <div className="card">
        {expenses.length === 0 && <p className="muted empty">No expenses yet.</p>}
        {expenses.map((expense, i) => {
          const custom = !STANDARD_TYPES.includes(expense.type);
          return (
            <div key={expense.id} className="row-grid expense-row" role="group" aria-label={`Expense ${i + 1}`}>
              <div className="row-name">
                <label htmlFor={`exp-name-${expense.id}`} className="visually-hidden">
                  Expense name
                </label>
                <input
                  id={`exp-name-${expense.id}`}
                  type="text"
                  value={expense.name}
                  maxLength={NAME_MAX}
                  placeholder="Expense name"
                  onChange={(e) => update(expense.id, { name: e.target.value })}
                />
              </div>
              {custom ? (
                <div className="num-field custom-type">
                  <label htmlFor={`exp-type-${expense.id}`} className="visually-hidden">
                    Custom category
                  </label>
                  <input
                    id={`exp-type-${expense.id}`}
                    type="text"
                    value={expense.type === 'Other' ? '' : expense.type}
                    maxLength={TYPE_MAX}
                    placeholder="Describe…"
                    onChange={(e) => {
                      const value = e.target.value;
                      if (CUSTOM_TYPE_PATTERN.test(value)) update(expense.id, { type: value || 'Other' });
                    }}
                  />
                  <button type="button" className="ghost-btn icon-btn" aria-label="Back to the category list" onClick={() => update(expense.id, { type: 'Bill' })}>
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <SelectField
                  id={`exp-type-${expense.id}`}
                  label="Category"
                  hideLabel
                  value={expense.type}
                  options={TYPE_OPTIONS}
                  onChange={(type) => update(expense.id, { type })}
                />
              )}
              <NumberField
                id={`exp-amt-${expense.id}`}
                label="Amount"
                hideLabel
                prefix="$"
                value={Math.abs(expense.amount)}
                onChange={(amount) => update(expense.id, { amount })}
              />
              <button
                type="button"
                className="ghost-btn icon-btn"
                aria-label={`Delete expense ${i + 1}`}
                onClick={() => onChange(expenses.filter((e) => e.id !== expense.id))}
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
            disabled={expenses.length >= MAX_ROWS}
            onClick={() => onChange([...expenses, { id: newId(), name: '', type: 'Bill', amount: 0 }])}
          >
            <Plus size={16} aria-hidden="true" /> Add expense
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
