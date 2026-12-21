import { useState, type RefObject } from 'react';
import { Plus } from 'lucide-react';
import { ModalSheet, TrashDeleteButton, newId } from '@hp/shared';
import { TAG_COLORS, TAG_NAME_MAX, findTagByName, type Tag } from '../lib/data';

interface TagsSheetProps {
  open: boolean;
  tags: readonly Tag[];
  /** How many notes use each tag. */
  counts: ReadonlyMap<string, number>;
  onAdd: (tag: Tag) => void;
  onChange: (tag: Tag) => void;
  onDelete: (tag: Tag) => void;
  onClose: () => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

const cleanName = (name: string) => name.trim().replace(/\s+/g, ' ');

/** Names for the tag colors, in the same order as TAG_COLORS. */
const COLOR_NAMES = ['Purple', 'Pink', 'Red', 'Orange', 'Yellow', 'Green', 'Teal', 'Blue'];

/** The one place to add tags ahead of time, rename them, change their colors and delete them. Opened from the Notes filters. */
export function TagsSheet({ open, tags, counts, onAdd, onChange, onDelete, onClose, restoreFocusRef }: TagsSheetProps) {
  return (
    <ModalSheet open={open} onClose={onClose} kicker="Notes" title="Tags" dismissStyle="x" restoreFocusRef={restoreFocusRef} className="tags-sheet">
      <NewTag tags={tags} onAdd={onAdd} />
      {tags.length === 0 ? (
        <p className="muted">No tags yet.</p>
      ) : (
        <ul className="tag-list">
          {tags.map((tag) => (
            <TagRow key={tag.id} tag={tag} others={tags.filter((t) => t.id !== tag.id)} count={counts.get(tag.id) ?? 0} onChange={onChange} onDelete={onDelete} />
          ))}
        </ul>
      )}
    </ModalSheet>
  );
}

/** Compact color selector: a native dropdown showing the chosen color as a dot. */
function ColorSelect({ value, label, onChange }: { value: string | null; label: string; onChange: (color: string | null) => void }) {
  return (
    <span className="tag-color">
      <span className={`tag-color-dot${value ? '' : ' none'}`} style={value ? { background: value } : undefined} aria-hidden="true" />
      <select className="tag-color-select" value={value ?? ''} aria-label={label} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">No color</option>
        {TAG_COLORS.map((c, i) => (
          <option key={c} value={c}>
            {COLOR_NAMES[i] ?? c}
          </option>
        ))}
      </select>
    </span>
  );
}

/** Name and optional color, checked like a new tag in the note form: trimmed, spaces collapsed, no duplicate name. */
function NewTag({ tags, onAdd }: { tags: readonly Tag[]; onAdd: (tag: Tag) => void }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState<string | null>(null);
  const clean = cleanName(name);
  const clash = clean ? findTagByName(tags, clean) : undefined;
  const add = () => {
    if (!clean || clash) return;
    onAdd({ id: newId(), name: clean, color });
    setName('');
    setColor(null);
  };
  return (
    <div className="tag-add">
      <div className="tag-line">
        <input
          className="hp-input"
          value={name}
          maxLength={TAG_NAME_MAX}
          placeholder="New tag"
          aria-label="New tag"
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <ColorSelect value={color} label="Color of the new tag" onChange={setColor} />
        <button type="button" className="secondary-btn tag-add-btn" onClick={add} disabled={!clean || !!clash}>
          <Plus size={16} aria-hidden="true" /> Add
        </button>
      </div>
      {clash && <p className="hp-form-error">There’s already a tag with that name.</p>}
    </div>
  );
}

function TagRow({ tag, others, count, onChange, onDelete }: { tag: Tag; others: Tag[]; count: number; onChange: (tag: Tag) => void; onDelete: (tag: Tag) => void }) {
  const [name, setName] = useState(tag.name);
  const clash = findTagByName(others, name);
  const commit = () => {
    const next = cleanName(name);
    if (!next || clash) setName(tag.name);
    else if (next !== tag.name) onChange({ ...tag, name: next });
  };
  return (
    <li className="tag-row">
      <div className="tag-line">
        <input
          className="hp-input"
          value={name}
          maxLength={TAG_NAME_MAX}
          aria-label={`Name of tag ${tag.name}`}
          onChange={(e) => setName(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <ColorSelect value={tag.color} label={`Color of tag ${tag.name}`} onChange={(color) => onChange({ ...tag, color })} />
        <span className="muted small tag-count" aria-label={count === 1 ? '1 note' : `${count} notes`}>
          {count}
        </span>
        <TrashDeleteButton className="row-delete" label={`Delete tag ${tag.name}`} onClick={() => onDelete(tag)} />
      </div>
      {clash && <p className="hp-form-error">There’s already a tag with that name.</p>}
    </li>
  );
}
