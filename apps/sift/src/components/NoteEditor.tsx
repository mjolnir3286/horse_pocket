import { useState } from 'react';
import { ModalSheet } from '@hp/shared';
import { formatRef, parseReference, refExists, verseText, type BibleText, type Ref } from '../lib/bible';
import { NOTE_MAX_LENGTH, type Note } from '../lib/data';

export interface NoteDraft {
  /** The note being edited, or null for a new one. */
  note: Note | null;
  /** The verse a new note starts linked to (from Read), or null. */
  ref: Ref | null;
}

interface Props {
  draft: NoteDraft | null;
  bible: BibleText | null;
  onClose: () => void;
  onSave: (draft: NoteDraft, text: string, ref: Ref | null) => void;
}

/** Add or edit a note. A note from Read starts linked to its verses; a standalone note can name a verse or not. */
export function NoteEditor({ draft, bible, onClose, onSave }: Props) {
  const [text, setText] = useState('');
  const [refText, setRefText] = useState('');
  const [error, setError] = useState<string | null>(null);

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

  const typed = refText.trim() ? parseReference(refText) : null;
  const ref = typed && (!bible || refExists(bible, typed)) ? typed : null;
  const quote = bible && ref?.verse ? verseText(bible, ref) : '';

  return (
    <ModalSheet
      open={draft !== null}
      onClose={onClose}
      kicker={draft?.note ? 'Edit' : 'New'}
      title="Note"
      dismiss="cancel"
      showDismissButton={false}
      className="note-editor"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft) return;
          if (refText.trim() && !ref) {
            setError("Couldn't find that verse.");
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
          <span className="hp-field-label">Verse (optional)</span>
          <input
            className="hp-input"
            value={refText}
            placeholder="John 3:16"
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
        <div className="hp-form-actions">
          <span className="hp-form-spacer" />
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary-btn">
            Save
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
