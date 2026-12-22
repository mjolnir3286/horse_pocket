import { useId, useState } from 'react';
import { FullScreenView, TrashDeleteButton } from '@hp/shared';
import { formatRef, parseReference, refExists, refText as textAt, type Library, type Ref } from '../lib/library';
import { NOTE_MAX_LENGTH, type Note } from '../lib/data';

export interface NoteDraft {
  /** The note being edited, or null for a new one. */
  note: Note | null;
  /** The paragraph a new note starts linked to (from Read), or null. */
  ref: Ref | null;
}

interface Props {
  draft: NoteDraft | null;
  library: Library | null;
  onClose: () => void;
  onSave: (draft: NoteDraft, text: string, ref: Ref | null) => void;
  onDelete: (id: string) => void;
}

/** Add or edit a note. A note from Read starts linked to its paragraphs; a standalone note can name a reference or not. */
export function NoteEditor({ draft, library, onClose, onSave, onDelete }: Props) {
  const [text, setText] = useState('');
  const [refText, setRefText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const formId = useId();

  // Each new draft starts the form over (adjusted while rendering, not in an effect).
  const [shownDraft, setShownDraft] = useState<NoteDraft | null>(null);
  if (draft !== shownDraft) {
    setShownDraft(draft);
    if (draft) {
      const start = draft.note?.ref ?? draft.ref;
      setText(draft.note?.text ?? '');
      setRefText(start ? formatRef(start) : '');
      setError(null);
    }
  }

  const typed = refText.trim() ? parseReference(refText, library) : null;
  const ref = typed && (!library || refExists(library, typed)) ? typed : null;
  const quote = library && ref?.para ? textAt(library, ref) : '';
  const editing = draft?.note ?? null;

  return (
    // The shared full-screen view, as in Sift: pinned back arrow on top, pinned Delete / Cancel / Save below.
    <FullScreenView
      open={draft !== null}
      onClose={onClose}
      kicker={draft?.note ? 'Edit' : 'New'}
      title="Note"
      className="note-editor"
      footer={
        <div className="hp-form-actions">
          {editing && (
            <TrashDeleteButton
              label="Delete note"
              onClick={() => {
                onDelete(editing.id);
                onClose();
              }}
            />
          )}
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
      <form
        id={formId}
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft) return;
          if (refText.trim() && !ref) {
            setError("Couldn't find that reference.");
            return;
          }
          if (!text.trim() && !ref) {
            setError('Write a note first.');
            return;
          }
          onSave(draft, text, ref);
        }}
      >
        <label className="hp-field">
          <span className="hp-field-label">Reference (optional)</span>
          <input
            className="hp-input"
            value={refText}
            placeholder="Amendment IV"
            onChange={(e) => {
              setRefText(e.target.value);
              setError(null);
            }}
          />
        </label>
        {quote && <blockquote className="note-quote">{quote}</blockquote>}
        <label className="hp-field">
          <span className="hp-field-label">Note</span>
          <textarea className="field" maxLength={NOTE_MAX_LENGTH} value={text} onChange={(e) => setText(e.target.value)} rows={6} />
        </label>
        {error && (
          <p className="hp-form-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </FullScreenView>
  );
}
