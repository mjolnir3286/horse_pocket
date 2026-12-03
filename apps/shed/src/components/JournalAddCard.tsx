import React, { useState } from 'react';
import { applyJournalForm, emptyJournalForm, type JournalEntry, type JournalForm } from '../lib/journal';
import { newId } from '../lib/storage';
import { JournalFields } from './JournalFields';

interface JournalAddCardProps {
  onAdd: (entry: JournalEntry) => void;
}

/** The "Add journal entry" form. The date and time start at now and can be changed. */
export const JournalAddCard: React.FC<JournalAddCardProps> = ({ onAdd }) => {
  const [form, setForm] = useState<JournalForm>(() => emptyJournalForm());
  const [error, setError] = useState<string | null>(null);

  const patch = (next: Partial<JournalForm>) => {
    setForm((f) => ({ ...f, ...next }));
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
    setForm(emptyJournalForm(form.kind));
  };

  return (
    <section className="card journal-card" aria-labelledby="journal-add-title">
      <h3 id="journal-add-title" className="card-title">
        New journal entry
      </h3>
      <p className="muted small">Saved on this device only. Journal entries never change your calories.</p>
      <form className="journal-form" onSubmit={submit} noValidate>
        <JournalFields form={form} onChange={patch} />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="primary-btn wide">
          Save entry
        </button>
      </form>
    </section>
  );
};
