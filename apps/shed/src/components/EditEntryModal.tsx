import React, { useId, useRef, useState } from 'react';
import { Repeat2, Trash2, X } from 'lucide-react';
import { useFocusTrap } from '@hp/shared';
import { applyEdit, formFromEntry, type EditForm } from '../lib/editEntry';
import { NUTRIENT_FIELDS, type NutrientKey } from '../lib/nutrition';
import { MEALS, type LogEntry, type Meal } from '../lib/storage';
import type { FoodTags } from '../lib/tags';
import { formatDay } from '../lib/dates';
import { Segmented } from './Segmented';
import { TagFields } from './TagFields';

interface EditEntryModalProps {
  entry: LogEntry;
  today: string;
  onClose: () => void;
  /** The saved food this entry came from, when it still exists, so its tags can be edited here. */
  tags?: FoodTags | null;
  /** `tags` is set only when the user changed them. */
  onSave: (entry: LogEntry, tags?: FoodTags) => void;
  onLogAgain: (entry: LogEntry) => void;
  onDelete: (entry: LogEntry) => void;
  restoreFocusRef?: React.RefObject<HTMLElement | null>;
}

/** Edits one logged food in place. The log keeps totals, so the values here are what was eaten. */
export const EditEntryModal: React.FC<EditEntryModalProps> = ({ entry, today, onClose, tags, onSave, onLogAgain, onDelete, restoreFocusRef }) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [form, setForm] = useState<EditForm>(() => formFromEntry(entry));
  const [error, setError] = useState<string | null>(null);
  const [tagDraft, setTagDraft] = useState<FoodTags | null>(tags ?? null);

  useFocusTrap(true, dialogRef, onClose, closeRef, restoreFocusRef);

  const patch = (next: Partial<EditForm>) => {
    setForm((f) => ({ ...f, ...next }));
    setError(null);
  };
  const setNutrient = (key: NutrientKey, value: string) => patch({ nutrients: { ...form.nutrients, [key]: value } });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const result = applyEdit(entry, form, today);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const tagsChanged = tags && tagDraft && (tags.meal !== tagDraft.meal || tags.type !== tagDraft.type);
    onSave(result.entry, tagsChanged ? tagDraft : undefined);
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        ref={dialogRef}
        className="modal-sheet edit-entry-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-header">
          <div>
            <p className="sheet-kicker">Logged {formatDay(entry.date, today)}</p>
            <h2 id={titleId} className="sheet-title">
              Edit food
            </h2>
          </div>
          <button ref={closeRef} type="button" className="secondary-btn icon-btn" aria-label="Close" onClick={onClose}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <form className="edit-entry-form" onSubmit={submit} noValidate>
          <label className="field">
            <span className="field-label">Food name</span>
            <input className="input" value={form.name} autoComplete="off" onChange={(e) => patch({ name: e.target.value })} />
          </label>

          <div className="field-row">
            <label className="field grow">
              <span className="field-label">Amount eaten</span>
              <input
                className="input"
                value={form.amountText}
                placeholder="e.g. 1½ servings"
                autoComplete="off"
                onChange={(e) => patch({ amountText: e.target.value })}
              />
            </label>
            <label className="field">
              <span className="field-label">Day</span>
              <input className="input" type="date" max={today} value={form.date} onChange={(e) => patch({ date: e.target.value })} />
            </label>
          </div>

          <fieldset className="nutrient-fieldset">
            <legend className="field-label">Totals for what you ate</legend>
            <p className="muted small">Updates this food everywhere it's logged. Only the amount eaten stays on this entry.</p>
            <div className="nutrient-grid">
              {NUTRIENT_FIELDS.map((f) => (
                <label key={f.key} className={`field nutrient-field ${f.key === 'calories' ? 'is-calories' : ''}`}>
                  <span className="field-label">
                    {f.label} <span className="unit">{f.unit}</span>
                  </span>
                  <input
                    className="input"
                    inputMode="decimal"
                    value={form.nutrients[f.key]}
                    onChange={(e) => setNutrient(f.key, e.target.value)}
                  />
                </label>
              ))}
            </div>
          </fieldset>

          <Segmented<Meal>
            label="Meal"
            value={form.meal}
            onChange={(meal) => patch({ meal })}
            options={MEALS.map((m) => ({ value: m.key, label: m.label }))}
          />

          {tagDraft && <TagFields value={tagDraft} onChange={(p) => setTagDraft((d) => (d ? { ...d, ...p } : d))} />}

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <div className="edit-entry-actions">
            <button type="button" className="danger-btn" onClick={() => onDelete(entry)}>
              <Trash2 size={16} aria-hidden="true" /> Delete
            </button>
            <button type="button" className="secondary-btn" onClick={() => onLogAgain(entry)}>
              <Repeat2 size={16} aria-hidden="true" /> Log again
            </button>
            <span className="edit-entry-spacer" />
            <button type="button" className="secondary-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="primary-btn">
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
