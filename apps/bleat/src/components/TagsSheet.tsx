import { useState, type RefObject } from 'react';
import { Ban } from 'lucide-react';
import { ModalSheet, TrashDeleteButton } from '@hp/shared';
import { TAG_COLORS, TAG_NAME_MAX, findTagByName, type Tag } from '../lib/data';

interface TagsSheetProps {
  open: boolean;
  tags: readonly Tag[];
  /** How many notes use each tag. */
  counts: ReadonlyMap<string, number>;
  onChange: (tag: Tag) => void;
  onDelete: (tag: Tag) => void;
  onClose: () => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

/** The one place to rename tags, change their colors and delete them. Opened from the Notes filters. */
export function TagsSheet({ open, tags, counts, onChange, onDelete, onClose, restoreFocusRef }: TagsSheetProps) {
  return (
    <ModalSheet open={open} onClose={onClose} kicker="Notes" title="Tags" restoreFocusRef={restoreFocusRef} className="tags-sheet">
      {tags.length === 0 ? (
        <p className="muted">No tags yet. Add them in a note.</p>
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

function TagRow({ tag, others, count, onChange, onDelete }: { tag: Tag; others: Tag[]; count: number; onChange: (tag: Tag) => void; onDelete: (tag: Tag) => void }) {
  const [name, setName] = useState(tag.name);
  const clash = findTagByName(others, name);
  const commit = () => {
    const next = name.trim().replace(/\s+/g, ' ');
    if (!next || clash) setName(tag.name);
    else if (next !== tag.name) onChange({ ...tag, name: next });
  };
  return (
    <li className="tag-row">
      <div className="tag-row-main">
        <input
          className="hp-input"
          value={name}
          maxLength={TAG_NAME_MAX}
          aria-label={`Name of tag ${tag.name}`}
          onChange={(e) => setName(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <TrashDeleteButton className="row-delete" label={`Delete tag ${tag.name}`} onClick={() => onDelete(tag)} />
      </div>
      {clash && <p className="hp-form-error">There’s already a tag with that name.</p>}
      <div className="swatches" role="group" aria-label={`Color of tag ${tag.name}`}>
        <button type="button" className={`swatch none${tag.color === null ? ' active' : ''}`} aria-label="No color" aria-pressed={tag.color === null} onClick={() => onChange({ ...tag, color: null })}>
          <Ban size={14} aria-hidden="true" />
        </button>
        {TAG_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            className={`swatch${tag.color === c ? ' active' : ''}`}
            style={{ background: c }}
            aria-label={`Color ${c}`}
            aria-pressed={tag.color === c}
            onClick={() => onChange({ ...tag, color: c })}
          />
        ))}
      </div>
      <p className="muted small">{count === 1 ? '1 note' : `${count} notes`}</p>
    </li>
  );
}
