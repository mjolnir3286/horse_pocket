import React from 'react';
import { isMealTag, mealTagLabel, type FoodTags } from '../lib/tags';
import { MEALS } from '../lib/storage';

interface TagFieldsProps {
  value: FoodTags;
  onChange: (patch: Partial<FoodTags>) => void;
}

/** Meal type select. */
export const TagFields: React.FC<TagFieldsProps> = ({ value, onChange }) => (
  <div className="field-row tag-fields">
    <label className="field grow">
      <span className="field-label">Meal type</span>
      <select
        className="input"
        value={value.meal}
        onChange={(e) => isMealTag(e.target.value) && onChange({ meal: e.target.value })}
      >
        {MEALS.map((m) => (
          <option key={m.key} value={m.key}>
            {mealTagLabel(m.key)}
          </option>
        ))}
      </select>
    </label>
  </div>
);
