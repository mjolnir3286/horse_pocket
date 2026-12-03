import React, { useId, useRef, useState } from 'react';
import { Repeat2, Trash2, X } from 'lucide-react';
import { useFocusTrap } from '@hp/shared';
import { applyJournalForm, formFromJournalEntry, type JournalEntry, type JournalForm } from '../lib/journal';
import { newId } from '../lib/storage';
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
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [form, setForm] = useState<JournalForm>(() => formFromJournalEntry(entry));
  const [error, setError] = useState<string | null>(null);

  useFocusTrap(true, dialogRef, onClose, closeRef, restoreFocusRef);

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
            <p className="sheet-kicker">{formatDay(entry.date, today)}</p>
            <h2 id={titleId} className="sheet-title">
              Journal entry
            </h2>
            {note && <p className="muted small journal-note">{note}</p>}
          </div>
          <button ref={closeRef} type="button" className="secondary-btn icon-btn" aria-label="Close" onClick={onClose}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <form className="edit-entry-form" onSubmit={submit} noValidate>
          <JournalFields form={form} onChange={patch} />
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
