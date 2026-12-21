import React, { useState } from 'react';
import { Repeat2 } from 'lucide-react';
import { FullScreenView, TrashDeleteButton } from '@hp/shared';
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

/** A food's label values and tags, with Log again. Opened from search results. A full-screen view (#404). */
export const FoodDetailsModal: React.FC<FoodDetailsModalProps> = ({ food, saved, tags, today, onClose, onSaveTags, onLogAgain, onDelete, restoreFocusRef }) => {
  const [draft, setDraft] = useState<FoodTags>(tags);

  const changed = draft.meal !== tags.meal || draft.type !== tags.type;

  return (
    <FullScreenView
      open
      onClose={onClose}
      kicker={`Last added ${formatDay(dayKey(new Date(food.lastUsedAt)), today)}`}
      title={food.name}
      className="food-details-view"
      restoreFocusRef={restoreFocusRef}
      footer={
        <div className="hp-form-actions edit-entry-actions">
          {saved && <TrashDeleteButton label={`Delete ${food.name}`} onClick={() => onDelete(food)} />}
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
      }
    >
      <p className="muted small">{food.servingSize ? `Per ${food.servingSize}` : 'Per serving'}</p>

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
      </div>
    </FullScreenView>
  );
};
