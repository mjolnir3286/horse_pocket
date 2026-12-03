import React, { useId, useRef, useState } from 'react';
import { Repeat2, Trash2, X } from 'lucide-react';
import { useFocusTrap } from '@hp/shared';
import { NUTRIENT_FIELDS } from '../lib/nutrition';
import type { FoodItem } from '../lib/storage';
import type { FoodTags } from '../lib/tags';
import { dayKey, formatDay } from '../lib/dates';
import { TagFields } from './TagFields';

interface FoodDetailsModalProps {
  food: FoodItem;
  /** False for a food that was logged but is no longer saved: there is nothing to delete. */
  saved: boolean;
  tags: FoodTags;
  today: string;
  onClose: () => void;
  onSaveTags: (food: FoodItem, tags: FoodTags) => void;
  onLogAgain: (food: FoodItem) => void;
  onDelete: (food: FoodItem) => void;
  restoreFocusRef?: React.RefObject<HTMLElement | null>;
}

/** A food's label values and tags, with Log again. Opened from search results. */
export const FoodDetailsModal: React.FC<FoodDetailsModalProps> = ({ food, saved, tags, today, onClose, onSaveTags, onLogAgain, onDelete, restoreFocusRef }) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [draft, setDraft] = useState<FoodTags>(tags);

  useFocusTrap(true, dialogRef, onClose, closeRef, restoreFocusRef);

  const changed = draft.meal !== tags.meal || draft.type !== tags.type;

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
            <p className="sheet-kicker">Last added {formatDay(dayKey(new Date(food.lastUsedAt)), today)}</p>
            <h2 id={titleId} className="sheet-title">
              {food.name}
            </h2>
            <p className="muted small">{food.servingSize ? `Per ${food.servingSize}` : 'Per serving'}</p>
          </div>
          <button ref={closeRef} type="button" className="secondary-btn icon-btn" aria-label="Close" onClick={onClose}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <dl className="food-facts">
          {NUTRIENT_FIELDS.filter((f) => food.per[f.key] != null).map((f) => (
            <div key={f.key}>
              <dt>{f.label}</dt>
              <dd>
                {food.per[f.key]} <span className="unit">{f.unit}</span>
              </dd>
            </div>
          ))}
        </dl>

        <div className="edit-entry-form">
          <TagFields value={draft} onChange={(p) => setDraft((d) => ({ ...d, ...p }))} />
          <div className="edit-entry-actions">
            {saved && (
              <button type="button" className="danger-btn" onClick={() => onDelete(food)}>
                <Trash2 size={16} aria-hidden="true" /> Delete
              </button>
            )}
            <span className="edit-entry-spacer" />
            {changed && (
              <button type="button" className="secondary-btn" onClick={() => onSaveTags(food, draft)}>
                Save tags
              </button>
            )}
            <button type="button" className="primary-btn" onClick={() => onLogAgain(food)}>
              <Repeat2 size={16} aria-hidden="true" /> Log again
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
