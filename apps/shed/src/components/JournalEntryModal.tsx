import React, { useId, useState } from 'react';
import { Eraser, Pencil, Repeat2, Save } from 'lucide-react';
import { FullScreenView, TrashDeleteButton } from '@hp/shared';
import { applyJournalForm, formFromJournalEntry, type JournalEntry, type JournalForm, type JournalType } from '../lib/journal';
import { newId } from '@hp/shared/ids';
import { formatDay } from '../lib/dates';
import { JournalFields } from './JournalFields';
import { LinkedText } from './LinkedText';

interface JournalEntryModalProps {
  entry: JournalEntry;
  type: JournalType | undefined;
  types: readonly JournalType[];
  note?: string | null;
  today: string;
  onClose: () => void;
  onSave: (entry: JournalEntry) => void;
  onLogAgain: (entry: JournalEntry) => void;
  onDelete: (entry: JournalEntry) => void;
  restoreFocusRef?: React.RefObject<HTMLElement | null>;
}

/** Shows one journal entry, with tappable URL values, then the same edit form as elsewhere. */
export const JournalEntryModal: React.FC<JournalEntryModalProps> = ({
  entry,
  type,
  types,
  note,
  today,
  onClose,
  onSave,
  onLogAgain,
  onDelete,
  restoreFocusRef,
}) => {
  const formId = useId();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<JournalForm>(() => formFromJournalEntry(entry));
  const [error, setError] = useState<string | null>(null);

  const patch = (next: Partial<JournalForm>) => {
    setForm((f) => ({ ...f, ...next }));
    setError(null);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const result = applyJournalForm(form, entry, newId, types);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onSave(result.entry);
  };

  const clear = () => {
    setForm({ typeId: form.typeId, title: '', values: {}, when: form.when });
    setError(null);
  };

  return (
    <FullScreenView
      open
      onClose={onClose}
      kicker={formatDay(entry.date, today)}
      title={editing ? 'Journal entry' : entry.title || type?.name || 'Journal entry'}
      className="edit-entry-view"
      restoreFocusRef={restoreFocusRef}
      headerActions={
        editing ? (
          <>
            <button type="button" className="ghost-btn icon-btn" aria-label="Clear form" title="Clear form" onClick={clear}>
              <Eraser size={18} aria-hidden="true" />
            </button>
            <button type="submit" form={formId} className="ghost-btn icon-btn" aria-label="Save" title="Save">
              <Save size={18} aria-hidden="true" />
            </button>
          </>
        ) : (
          <button type="button" className="ghost-btn icon-btn" aria-label="Edit journal entry" title="Edit" onClick={() => setEditing(true)}>
            <Pencil size={18} aria-hidden="true" />
          </button>
        )
      }
      footer={
        <div className="hp-form-actions">
          <TrashDeleteButton label="Delete journal entry" onClick={() => onDelete(entry)} />
          <button type="button" className="secondary-btn" onClick={() => onLogAgain(entry)}>
            <Repeat2 size={16} aria-hidden="true" /> Log again
          </button>
          <span className="hp-form-spacer" />
          {editing ? (
            <>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  setForm(formFromJournalEntry(entry));
                  setError(null);
                  setEditing(false);
                }}
              >
                Cancel
              </button>
              <button type="submit" form={formId} className="primary-btn">
                Save
              </button>
            </>
          ) : (
            <button type="button" className="primary-btn" onClick={() => setEditing(true)}>
              Edit
            </button>
          )}
        </div>
      }
    >
      {note && <p className="muted small journal-note">{note}</p>}
      {!type ? (
        <p className="muted">This entry's type is no longer available.</p>
      ) : editing ? (
        <form id={formId} className="edit-entry-form" onSubmit={submit} noValidate>
          <JournalFields form={form} type={type} onChange={patch} />
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </form>
      ) : (
        <dl className="journal-detail-fields">
          <div>
            <dt>Title</dt>
            <dd>{entry.title ? <LinkedText value={entry.title} /> : '–'}</dd>
          </div>
          {type.fields.map((field) => {
            const value = entry.values[field.id] ?? '';
            if (!value) return null;
            return (
              <div key={field.id}>
                <dt>{field.name}</dt>
                <dd>{field.kind === 'short' || field.kind === 'long' ? <LinkedText value={value} /> : value}</dd>
              </div>
            );
          })}
        </dl>
      )}
    </FullScreenView>
  );
};
