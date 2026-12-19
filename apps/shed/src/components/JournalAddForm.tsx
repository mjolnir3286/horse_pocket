import React, { useState } from 'react';
import { Pill, MessageSquareText, StickyNote } from 'lucide-react';
import { applyJournalForm, emptyJournalForm, JOURNAL_KINDS, type JournalEntry, type JournalForm, type JournalKind } from '../lib/journal';
import { newId } from '../lib/storage';
import { JournalFields } from './JournalFields';

const KIND_ICONS = { medication: Pill, thoughts: MessageSquareText, note: StickyNote } as const;

interface JournalAddFormProps {
  /** Set by Log again, so the type step is skipped and the form starts filled in. */
  initial?: JournalForm;
  /** Saved journal entries, for medication name suggestions (#194). */
  journalEntries: readonly JournalEntry[];
  onAdd: (entry: JournalEntry) => void;
  onCancel: () => void;
}

/** Add a journal entry: pick Medication, Thoughts, or Note, then fill in that form. The time starts at now. */
export const JournalAddForm: React.FC<JournalAddFormProps> = ({ initial, journalEntries, onAdd, onCancel }) => {
  const [form, setForm] = useState<JournalForm | null>(initial ?? null);
  const [error, setError] = useState<string | null>(null);

  if (!form) {
    return (
      <div className="add-choices" role="group" aria-label="Type of entry">
        {JOURNAL_KINDS.map((k) => {
          const Icon = KIND_ICONS[k.key];
          return (
            <button key={k.key} type="button" className="card add-choice" onClick={() => setForm(emptyJournalForm(k.key as JournalKind))}>
              <Icon size={22} aria-hidden="true" />
              <span>{k.label}</span>
            </button>
          );
        })}
        <button type="button" className="secondary-btn wide" onClick={onCancel}>
          Cancel
        </button>
      </div>
    );
  }

  const patch = (next: Partial<JournalForm>) => {
    setForm((f) => (f ? { ...f, ...next } : f));
    setError(null);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const result = applyJournalForm(form, null, newId);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onAdd(result.entry);
  };

  return (
    <section className="card journal-card" aria-label={`New ${JOURNAL_KINDS.find((k) => k.key === form.kind)?.label.toLowerCase()} entry`}>
      <p className="muted small">Saved on this device only. Journal entries never change your calories.</p>
      <form className="journal-form" onSubmit={submit} noValidate>
        <JournalFields form={form} onChange={patch} hideKind medEntries={journalEntries} />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="hp-form-actions">
          <span className="hp-form-spacer" />
          <button type="button" className="secondary-btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="primary-btn">
            Add
          </button>
        </div>
      </form>
    </section>
  );
};
