import { useEffect } from 'react';
import { X } from 'lucide-react';
import {
  CUSTOM_TYPE_PATTERN,
  EXPENSE_TYPES,
  NAME_MAX,
  PER_LABELS,
  TYPE_MAX,
  type DisplayTimeframe,
  type ExpenseRow,
} from '../lib/data';
import { formatCurrency } from '../lib/money';
import { NumberField, PeriodSelect, SelectField, ViewHead } from './fields';
import { TrashDeleteButton } from '@hp/shared';

const STANDARD_TYPES: readonly string[] = EXPENSE_TYPES.filter((t) => t !== 'Other');
const TYPE_OPTIONS = EXPENSE_TYPES.map((t) => ({ value: t as string, label: t }));

interface Props {
  expenses: ExpenseRow[];
  onChange: (expenses: ExpenseRow[]) => void;
  display: DisplayTimeframe;
  onDisplayChange: (value: DisplayTimeframe) => void;
  total: number;
  /** Id of a row just added from the + button, so its name field gets focus. */
  focusId?: string | null;
  /** Called when a row's delete button is tapped, before the row is removed. */
  onDelete?: (id: string) => void;
}

export default function ExpensesView({ expenses, onChange, display, onDisplayChange, total, focusId, onDelete }: Props) {
  // A row added from the + button: put the cursor in its name field so typing can start right away.
  useEffect(() => {
    if (!focusId) return;
    const input = document.getElementById(`exp-name-${focusId}`);
    if (!(input instanceof HTMLInputElement)) return;
    input.scrollIntoView({ block: 'center' });
    // Next frame, after the chooser sheet closes and hands focus back to the + button.
    const frame = requestAnimationFrame(() => {
      input.focus({ preventScroll: true });
      input.select();
    });
    return () => cancelAnimationFrame(frame);
  }, [focusId]);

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
              <TrashDeleteButton
                className="row-delete"
                label={`Delete expense ${i + 1}`}
                onClick={() => {
                  onDelete?.(expense.id);
                  onChange(expenses.filter((e) => e.id !== expense.id));
                }}
              />
            </div>
          );
        })}
        <div className="card-foot">
          <p className="total">
            Total <strong className="amount-negative">{formatCurrency(total)}</strong>{' '}
            <span className="muted small">/ {PER_LABELS[display]}</span>
          </p>
        </div>
      </div>
    </section>
  );
}
