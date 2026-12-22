import { useState } from 'react';
import { Gift, StickyNote } from 'lucide-react';
import { ModalSheet } from '@hp/shared';
import { NOTE_MAX, type NoteKind, type PersonNote } from '../lib/people';

/** Edit a note or gift idea. */
export function NoteSheet({ note, onSave, onClose }: { note: PersonNote; onSave: (note: PersonNote) => void; onClose: () => void }) {
  const [text, setText] = useState(note.text);
  const [kind, setKind] = useState<NoteKind>(note.kind);
  return (
    <ModalSheet open onClose={onClose} kicker="Notes" title={kind === 'gift' ? 'Edit gift idea' : 'Edit note'} dismiss="cancel" showDismissButton={false}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const body = text.trim();
          if (body) onSave({ ...note, kind, text: body });
        }}
      >
        <div className="note-kind" role="group" aria-label="Kind">
          <button type="button" className={kind === 'note' ? 'filter-chip active' : 'filter-chip'} aria-pressed={kind === 'note'} onClick={() => setKind('note')}>
            <StickyNote size={14} aria-hidden="true" />
            Note
          </button>
          <button type="button" className={kind === 'gift' ? 'filter-chip active' : 'filter-chip'} aria-pressed={kind === 'gift'} onClick={() => setKind('gift')}>
            <Gift size={14} aria-hidden="true" />
            Gift idea
          </button>
        </div>
        <textarea className="hp-input note-edit" rows={6} maxLength={NOTE_MAX} aria-label="Text" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="hp-form-actions">
          <span className="hp-form-spacer" />
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary-btn" disabled={!text.trim()}>
            Save
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
