import { type RefObject } from 'react';
import { Pencil } from 'lucide-react';
import { FullScreenView, TrashDeleteButton } from '@hp/shared';
import { type Note, type Tag } from '../lib/data';
import { Markdown } from './Markdown';
import { displayTitle } from '../lib/markdown';
import { TagDot } from './TagDot';

interface NoteViewProps {
  note: Note;
  tags: readonly Tag[];
  onToggleCheck: (note: Note, line: number) => void;
  onEdit: (note: Note) => void;
  onDelete: (note: Note) => void;
  onClose: () => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

/**
 * Reads a note with its Markdown rendered (#336). Checklist boxes can be tapped here and save in place.
 * Edit opens the note form; Delete uses the shared trash icon, like the note form.
 * Full-screen view (#404): the pinned top-left back arrow closes it, and Delete and Edit stay in the pinned bottom bar.
 */
export function NoteView({ note, tags, onToggleCheck, onEdit, onDelete, onClose, restoreFocusRef }: NoteViewProps) {
  const noteTags = note.tags.map((id) => tags.find((t) => t.id === id)).filter((t): t is Tag => t !== undefined);
  return (
    <FullScreenView
      open
      onClose={onClose}
      kicker="Note"
      title={displayTitle(note)}
      className="note-screen note-view-screen"
      restoreFocusRef={restoreFocusRef}
      footer={
        <div className="hp-form-actions note-view-actions">
          <TrashDeleteButton label="Delete note" onClick={() => onDelete(note)} />
          <span className="hp-form-spacer" />
          <button type="button" className="primary-btn" onClick={() => onEdit(note)}>
            <Pencil size={16} aria-hidden="true" /> Edit
          </button>
        </div>
      }
    >
      <div className="note-view-body">
        <div className="note-meta small">
          <span className="muted">{dateFormat.format(new Date(note.createdAt))}</span>
          {noteTags.map((t) => (
            <span key={t.id} className="note-tag">
              <TagDot color={t.color} />
              {t.name}
            </span>
          ))}
        </div>
        {note.text.trim() !== '' && <Markdown text={note.text} onToggleCheck={(line) => onToggleCheck(note, line)} />}
      </div>
    </FullScreenView>
  );
}
