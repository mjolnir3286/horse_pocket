import React, { useEffect, useState } from 'react';
import { applyJournalForm, type JournalEntry, type JournalForm, type JournalType } from '../lib/journal';
import { newId } from '@hp/shared/ids';
import { JournalFields } from './JournalFields';

interface JournalAddFormProps {
  initial: JournalForm;
  type: JournalType;
  types: readonly JournalType[];
  journalEntries: readonly JournalEntry[];
  onAdd: (entry: JournalEntry) => void;
  formId?: string;
  clearRef?: React.MutableRefObject<(() => void) | null>;
}

export const JournalAddForm: React.FC<JournalAddFormProps> = ({ initial, type, types, journalEntries, onAdd, formId, clearRef }) => {
  const [form, setForm] = useState<JournalForm>(initial);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!clearRef) return;
    clearRef.current = () => {
      setForm({ typeId: initial.typeId, title: '', values: {}, when: form.when });
      setError(null);
    };
    return () => {
      clearRef.current = null;
    };
  }, [clearRef, form.when, initial.typeId]);

  const patch = (next: Partial<JournalForm>) => {
    setForm((f) => ({ ...f, ...next }));
    setError(null);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const result = applyJournalForm(form, null, newId, types);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onAdd(result.entry);
  };

  return (
    <section className="card journal-card" aria-label={`New ${type.name.toLowerCase()} entry`}>
      <p className="muted small">Saved on this device only. Journal entries never change your calories.</p>
      <form id={formId} className="journal-form" onSubmit={submit} noValidate>
        <JournalFields form={form} type={type} onChange={patch} journalEntries={journalEntries} />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </section>
  );
};
