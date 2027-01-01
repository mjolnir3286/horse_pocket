import { useMemo, useRef, useState, type RefObject } from 'react';
import { EmptyMatches, FullScreenView, HeaderSearch, type NamedList } from '@hp/shared';
import type { FoodItem } from '../lib/storage';
import { foodsNotInMeal } from '../lib/meals';

interface MealFoodPickerProps {
  open: boolean;
  meal: NamedList;
  foods: readonly FoodItem[];
  onClose: () => void;
  /** Called with the checked saved food ids. They join the meal at 1 serving each. */
  onAdd: (foodIds: string[]) => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

const countText = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many);

/**
 * Add food inside a meal: a searchable full-screen list of saved foods with checkboxes, like the shared
 * list picker, and pinned Cancel / Add. Only foods not already in the meal are listed, since a meal
 * holds each food once and adding never changes the servings already saved.
 */
export function MealFoodPicker({ open, meal, foods, onClose, onAdd, restoreFocusRef }: MealFoodPickerProps) {
  const [query, setQuery] = useState('');
  const [checked, setChecked] = useState<ReadonlySet<string>>(() => new Set());
  const addRef = useRef<() => void>(() => {});
  const available = useMemo(() => foodsNotInMeal(meal, foods, ''), [meal, foods]);
  const shown = useMemo(() => foodsNotInMeal(meal, foods, query), [meal, foods, query]);
  const picked = available.filter((f) => checked.has(f.id)).map((f) => f.id);
  // eslint-disable-next-line react-hooks/refs -- keeps the ref current for callbacks that need the latest value
  addRef.current = () => {
    if (picked.length) onAdd(picked);
  };

  const toggle = (id: string, on: boolean) =>
    setChecked((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  return (
    <FullScreenView
      open={open}
      onClose={onClose}
      kicker={meal.name}
      title="Add food"
      className="hp-list-picker shed-library-view shed-meal-food-picker"
      restoreFocusRef={restoreFocusRef}
      footer={
        <div className="hp-form-actions">
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="primary-btn" disabled={picked.length === 0} onClick={() => addRef.current()}>
            {picked.length ? 'Add ' + countText(picked.length, 'food', 'foods') : 'Add'}
          </button>
        </div>
      }
    >
      {available.length > 0 && (
        <div className="shed-library-header-search">
          <HeaderSearch tabKey="meal-food-picker" mode="local" value={query} onValueChange={setQuery} label="Search saved foods" placeholder="Search saved foods" />
        </div>
      )}
      <div className="shed-library-body">
        {foods.length === 0 ? (
          <p className="muted">No saved foods yet.</p>
        ) : available.length === 0 ? (
          <p className="muted">Every saved food is already in this meal.</p>
        ) : shown.length === 0 ? (
          <EmptyMatches listName="saved foods" />
        ) : (
          <ul className="hp-list-picker-list" aria-label="Saved foods">
            {shown.map((food) => (
              <li key={food.id}>
                <label className="hp-list-picker-row">
                  <input type="checkbox" checked={checked.has(food.id)} onChange={(e) => toggle(food.id, e.target.checked)} />
                  <span className="hp-list-picker-name">{food.name}</span>
                  <span className="muted small">{food.per.calories ?? '–'} kcal</span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
    </FullScreenView>
  );
}
