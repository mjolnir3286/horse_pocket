import React, { useId, useState } from 'react';
import { Repeat2 } from 'lucide-react';
import { FullScreenView, TrashDeleteButton } from '@hp/shared';
import { applyJournalForm, formFromJournalEntry, type JournalEntry, type JournalForm } from '../lib/journal';
import { newId } from '@hp/shared/ids';
import { formatDay } from '../lib/dates';
import { JournalFields } from './JournalFields';

interface JournalEntryModalProps {
  entry: JournalEntry;
  /** For a medication: "last taken 5 hours ago". Shown under the title. */
  note?: string | null;
  today: string;
  onClose: () => void;
  onSave: (entry: JournalEntry) => void;
  onLogAgain: (entry: JournalEntry) => void;
  onDelete: (entry: JournalEntry) => void;
  restoreFocusRef?: React.RefObject<HTMLElement | null>;
}

/** Shows and edits one journal entry, including its exact date and time. */
export const JournalEntryModal: React.FC<JournalEntryModalProps> = ({ entry, note, today, onClose, onSave, onLogAgain, onDelete, restoreFocusRef }) => {
  const formId = useId();
  const [form, setForm] = useState<JournalForm>(() => formFromJournalEntry(entry));
  const [error, setError] = useState<string | null>(null);

  const patch = (next: Partial<JournalForm>) => {
    setForm((f) => ({ ...f, ...next }));
    setError(null);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const result = applyJournalForm(form, entry, newId);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onSave(result.entry);
  };

  return (
    <FullScreenView
      open
      onClose={onClose}
      kicker={formatDay(entry.date, today)}
      title="Journal entry"
      className="edit-entry-view"
      restoreFocusRef={restoreFocusRef}
      footer={
        <div className="hp-form-actions">
          <TrashDeleteButton label="Delete journal entry" onClick={() => onDelete(entry)} />
          <button type="button" className="secondary-btn" onClick={() => onLogAgain(entry)}>
            <Repeat2 size={16} aria-hidden="true" /> Log again
          </button>
          <span className="hp-form-spacer" />
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form={formId} className="primary-btn">
            Save
          </button>
        </div>
      }
    >
      {note && <p className="muted small journal-note">{note}</p>}
        <form id={formId} className="edit-entry-form" onSubmit={submit} noValidate>
          <JournalFields form={form} onChange={patch} />
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </form>
    </FullScreenView>
  );
};
