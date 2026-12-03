import React from 'react';
import { FOOD_TYPES, isFoodType, isMealTag, mealTagLabel, type FoodTags } from '../lib/tags';
import { MEALS } from '../lib/storage';

interface TagFieldsProps {
  value: FoodTags;
  onChange: (patch: Partial<FoodTags>) => void;
}

/** The two food tags as selects: meal type and food type. */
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
    <label className="field grow">
      <span className="field-label">Food type</span>
      <select
        className="input"
        value={value.type}
        onChange={(e) => isFoodType(e.target.value) && onChange({ type: e.target.value })}
      >
        {FOOD_TYPES.map((t) => (
          <option key={t.key} value={t.key}>
            {t.label}
          </option>
        ))}
      </select>
    </label>
  </div>
);
