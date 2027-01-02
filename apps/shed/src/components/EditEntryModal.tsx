import React, { useId, useState } from 'react';
import { Repeat2, Save, Trash2, X } from 'lucide-react';
import { ActionMenu, FullScreenView } from '@hp/shared';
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
  const formId = useId();
  const [form, setForm] = useState<EditForm>(() => formFromEntry(entry));
  const [error, setError] = useState<string | null>(null);
  const [tagDraft, setTagDraft] = useState<FoodTags | null>(tags ?? null);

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
    const tagsChanged = tags && tagDraft && tags.meal !== tagDraft.meal;
    onSave(result.entry, tagsChanged ? tagDraft : undefined);
  };

  return (
    <FullScreenView
      open
      onClose={onClose}
      kicker={`Logged ${formatDay(entry.date, today)}`}
      title="Edit food"
      className="edit-entry-view"
      restoreFocusRef={restoreFocusRef}
      headerActions={
        <>
          <button type="submit" form={formId} className="ghost-btn icon-btn" aria-label="Save" title="Save">
            <Save size={18} aria-hidden="true" />
          </button>
          <button type="button" className="ghost-btn icon-btn" aria-label="Cancel" title="Cancel" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
          <ActionMenu
            label={`More actions for ${entry.name}`}
            items={[
              { label: 'Log again', icon: Repeat2, onSelect: () => onLogAgain(entry) },
              { label: 'Delete', icon: Trash2, danger: true, onSelect: () => onDelete(entry) },
            ]}
          />
        </>
      }
    >
        <form id={formId} className="edit-entry-form" onSubmit={submit} noValidate>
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

        </form>
    </FullScreenView>
  );
};
