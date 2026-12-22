import { useState } from 'react';
import { ModalSheet } from '@hp/shared';
import { NOTE_MAX, type PersonNote } from '../lib/people';

/** Edit a note. */
export function NoteSheet({ note, onSave, onClose }: { note: PersonNote; onSave: (note: PersonNote) => void; onClose: () => void }) {
  const [text, setText] = useState(note.text);
  return (
    <ModalSheet open onClose={onClose} kicker="Notes" title="Edit note" dismiss="cancel" showDismissButton={false}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const body = text.trim();
          if (body) onSave({ ...note, text: body });
        }}
      >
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
