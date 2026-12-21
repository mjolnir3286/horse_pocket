import React, { useState } from 'react';
import { applyJournalForm, JOURNAL_KINDS, type JournalEntry, type JournalForm } from '../lib/journal';
import { newId } from '../lib/storage';
import { JournalFields } from './JournalFields';

interface JournalAddFormProps {
  /** The entry type picked in the journal type chooser, or the filled-in form from Log again. */
  initial: JournalForm;
  /** Saved journal entries, for medication name suggestions (#194). */
  journalEntries: readonly JournalEntry[];
  onAdd: (entry: JournalEntry) => void;
  /** `id` of the form, so the full-screen view's pinned Add button can submit it (#404). */
  formId?: string;
}

/** Add a journal entry form. The type is picked beforehand in the Add to journal popup. The time starts at now. */
export const JournalAddForm: React.FC<JournalAddFormProps> = ({ initial, journalEntries, onAdd, formId }) => {
  const [form, setForm] = useState<JournalForm>(initial);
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
  };

  return (
    <section className="card journal-card" aria-label={`New ${JOURNAL_KINDS.find((k) => k.key === form.kind)?.label.toLowerCase()} entry`}>
      <p className="muted small">Saved on this device only. Journal entries never change your calories.</p>
      <form id={formId} className="journal-form" onSubmit={submit} noValidate>
        <JournalFields form={form} onChange={patch} hideKind medEntries={journalEntries} />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </section>
  );
};
