import { useId, useState, type FormEvent, type RefObject } from 'react';
import { Mic, Plus, Trash2 } from 'lucide-react';
import { ModalSheet, newId } from '@hp/shared';
import { TAG_NAME_MAX, TEXT_MAX, TITLE_MAX, findTagByName, firstLine, type Note, type Tag } from '../lib/data';
import { TagDot } from './TagDot';

export interface NoteDraft {
  title: string;
  text: string;
  tags: string[];
}

interface NoteFormProps {
  /** The note being edited, or null for a new one. */
  note: Note | null;
  /** Starts the form filled in (a note that was just transcribed). */
  initial?: NoteDraft;
  tags: readonly Tag[];
  /** Disabled when the device can't do speech-to-text or has no mic. */
  micAvailable: boolean;
  onSave: (draft: NoteDraft, newTags: Tag[]) => void;
  /** Saves what's in the form, then dictates into this note on the Voice tab. */
  onDictate: (draft: NoteDraft, newTags: Tag[]) => void;
  onDelete?: (note: Note) => void;
  onCancel: () => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * Add or edit a note: full screen on phones, with Shed's form buttons. The title is optional: the first line
 * is the title until the user sets one. Tags can be picked or created here, but not renamed or deleted.
 */
export function NoteForm({ note, initial, tags, micAvailable, onSave, onDictate, onDelete, onCancel, restoreFocusRef }: NoteFormProps) {
  const fieldId = useId();
  const [draft, setDraft] = useState<NoteDraft>(() => initial ?? { title: note?.title ?? '', text: note?.text ?? '', tags: note?.tags ?? [] });
  const [newTags, setNewTags] = useState<Tag[]>([]);
  const [tagName, setTagName] = useState('');

  const allTags = [...tags, ...newTags];
  const toggle = (id: string) =>
    setDraft((d) => ({ ...d, tags: d.tags.includes(id) ? d.tags.filter((t) => t !== id) : [...d.tags, id] }));

  const addTag = () => {
    const name = tagName.trim().replace(/\s+/g, ' ');
    if (!name) return;
    const existing = findTagByName(allTags, name);
    const tag = existing ?? { id: newId(), name, color: null };
    if (!existing) setNewTags((t) => [...t, tag]);
    setDraft((d) => (d.tags.includes(tag.id) ? d : { ...d, tags: [...d.tags, tag.id] }));
    setTagName('');
  };

  const usedNewTags = () => newTags.filter((t) => draft.tags.includes(t.id));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave(draft, usedNewTags());
  };

  return (
    // The shared sheet; the form has its own Cancel, as in Shed. Full screen on phones (app.css).
    <ModalSheet open onClose={onCancel} kicker={note ? 'Edit' : 'New'} title="Note" className="note-sheet" dismiss="cancel" showDismissButton={false} restoreFocusRef={restoreFocusRef}>
        <form className="note-form" onSubmit={submit} noValidate>
          <label className="hp-field">
            <span className="hp-field-label">Title</span>
            <input
              className="hp-input"
              value={draft.title}
              maxLength={TITLE_MAX}
              placeholder={firstLine(draft.text) || 'First line of the note'}
              autoComplete="off"
              onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
            />
          </label>

          <div className="hp-field note-text-field">
            <div className="note-text-head">
              <label className="hp-field-label" htmlFor={`${fieldId}-text`}>
                Note
              </label>
              <button
                type="button"
                className="ghost-btn icon-btn"
                aria-label="Dictate into this note"
                title="Dictate into this note"
                disabled={!micAvailable}
                onClick={() => onDictate(draft, usedNewTags())}
              >
                <Mic size={18} aria-hidden="true" />
              </button>
            </div>
            <textarea
              id={`${fieldId}-text`}
              className="hp-input note-text"
              value={draft.text}
              maxLength={TEXT_MAX}
              onChange={(e) => setDraft((d) => ({ ...d, text: e.target.value }))}
            />
          </div>

          <fieldset className="hp-field tag-picker">
            <legend className="hp-field-label">Tags</legend>
            {allTags.length > 0 && (
              <div className="hp-chip-scroll tag-choices" role="group" aria-label="Tags">
                {allTags.map((tag) => {
                  const on = draft.tags.includes(tag.id);
                  return (
                    <button key={tag.id} type="button" className={on ? 'filter-chip active' : 'filter-chip'} aria-pressed={on} onClick={() => toggle(tag.id)}>
                      <TagDot color={tag.color} />
                      {tag.name}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="tag-new">
              <input
                className="hp-input"
                value={tagName}
                maxLength={TAG_NAME_MAX}
                placeholder="New tag"
                aria-label="New tag"
                autoComplete="off"
                onChange={(e) => setTagName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag();
                  }
                }}
              />
              <button type="button" className="secondary-btn" onClick={addTag} disabled={!tagName.trim()}>
                <Plus size={16} aria-hidden="true" /> Add
              </button>
            </div>
          </fieldset>

          <div className="hp-form-actions">
            {note && onDelete && (
              <button type="button" className="danger-btn" onClick={() => onDelete(note)}>
                <Trash2 size={16} aria-hidden="true" /> Delete
              </button>
            )}
            <span className="hp-form-spacer" />
            <button type="button" className="secondary-btn" onClick={onCancel}>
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
