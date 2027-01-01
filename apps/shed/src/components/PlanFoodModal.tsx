import React, { useEffect, useId, useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import {
  formatAmount,
  scaleNutrients,
  servingsFromAmount,
  type AmountMode,
} from '../lib/nutrition';
import { MEALS, type FoodItem, type Meal, type PlanEntry } from '../lib/storage';
import { formatDay } from '../lib/dates';
import { FullScreenView, type NamedList } from '@hp/shared';
import { foodsInMeal, mealSlotLabel, mealTotals, planMealChoices, slotOf } from '../lib/meals';
import { Segmented } from './Segmented';

interface PlanFoodModalProps {
  open: boolean;
  date: string;
  initialMeal: Meal;
  foods: FoodItem[];
  /** Saved meals, offered on the Meals side of the Meals / Foods switcher. */
  meals: readonly NamedList[];
  onClose: () => void;
  onSave: (item: Omit<PlanEntry, 'id' | 'createdAt'>) => void;
  /** Adds every food in a saved meal at once, with one toast. */
  onAddMeal: (meal: NamedList, date: string, slot: Meal) => void;
  onGoToAdd: () => void;
  restoreFocusRef?: React.RefObject<HTMLElement | null>;
}

const toPositiveNum = (s: string): number | null => {
  const t = s.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n > 0 ? n : null;
};

export const PlanFoodModal: React.FC<PlanFoodModalProps> = ({
  open,
  date,
  initialMeal,
  foods,
  meals,
  onClose,
  onSave,
  onAddMeal,
  onGoToAdd,
  restoreFocusRef,
}) => {
  const formId = useId();
  const [meal, setMeal] = useState<Meal>(initialMeal);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [amount, setAmount] = useState('1');
  const [mode, setMode] = useState<AmountMode>('servings');
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<'meals' | 'foods'>('foods');
  const [mealQuery, setMealQuery] = useState('');
  const [selectedMealId, setSelectedMealId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
      setMeal(initialMeal);
      setQuery('');
      setSelectedId(foods[0]?.id ?? null);
      setAmount('1');
      setMode('servings');
      setError(null);
      setKind(meals.length > 0 ? 'meals' : 'foods');
      setMealQuery('');
      setSelectedMealId(null);
    }
  }, [open, initialMeal, foods, meals]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...foods].sort((a, b) => (a.lastUsedAt < b.lastUsedAt ? 1 : -1));
    return q ? sorted.filter((f) => f.name.toLowerCase().includes(q)) : sorted;
  }, [foods, query]);

  const selectedFood = useMemo(
    () => foods.find((f) => f.id === selectedId) ?? filtered[0] ?? null,
    [foods, selectedId, filtered]
  );

  useEffect(() => {
    if (mode === 'grams' && !selectedFood?.servingGrams) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
      setMode('servings');
    }
  }, [mode, selectedFood]);

  const mealChoices = useMemo(() => planMealChoices(meals, meal, mealQuery), [meals, meal, mealQuery]);
  const orderedMeals = [...mealChoices.inSlot, ...mealChoices.other];
  const selectedMeal = orderedMeals.find((m) => m.id === selectedMealId) ?? orderedMeals[0] ?? null;
  const showMeals = kind === 'meals';

  if (!open) return null;

  const amountNum = toPositiveNum(amount) ?? 0;
  const servings = selectedFood ? servingsFromAmount(amountNum, mode, selectedFood.servingGrams) : null;
  const totals = selectedFood && servings != null ? scaleNutrients(selectedFood.per, servings) : null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFood) {
      setError('Choose a saved food first.');
      return;
    }
    if (!servings || !totals) {
      setError('Enter an amount greater than zero.');
      return;
    }
    onSave({
      date,
      meal,
      foodId: selectedFood.id,
      name: selectedFood.name,
      servings,
      amountText: formatAmount(amountNum, mode),
      nutrients: totals,
    });
    onClose();
  };

  const addSavedMeal = () => {
    if (!selectedMeal) return;
    onAddMeal(selectedMeal, date, meal);
    onClose();
  };

  const switcher = (
    <Segmented<'meals' | 'foods'>
      label="Add"
      hideLabel
      value={kind}
      onChange={setKind}
      options={[
        { value: 'meals', label: 'Meals' },
        { value: 'foods', label: 'Foods' },
      ]}
    />
  );

  const slotPicker = (
    <Segmented<Meal>
      label="Meal slot"
      value={meal}
      onChange={setMeal}
      options={MEALS.map((m) => ({ value: m.key, label: m.label }))}
    />
  );

  const mealOption = (m: NamedList) => {
    const active = selectedMeal?.id === m.id;
    const totals = mealTotals(m, foods);
    const n = totals.nutrients;
    return (
      <li key={m.id}>
        <button
          type="button"
          role="option"
          aria-selected={active}
          className={`plan-food-option plan-meal-option ${active ? 'is-active' : ''}`}
          onClick={() => setSelectedMealId(m.id)}
        >
          <span className="entry-name">{m.name}</span>
          <span className="entry-meta">
            {slotOf(m) !== meal ? mealSlotLabel(slotOf(m)) + ' · ' : ''}
            {totals.count} {totals.count === 1 ? 'food' : 'foods'} · {n.calories != null ? n.calories.toLocaleString() : '–'} kcal · P {n.protein ?? '–'} g · C{' '}
            {n.carbs ?? '–'} g · F {n.fat ?? '–'} g
          </span>
        </button>
      </li>
    );
  };

  return (
    <FullScreenView
      open
      onClose={onClose}
      kicker={`Plan meal · ${formatDay(date)}`}
      title={showMeals ? 'Add saved meal' : 'Add saved food'}
      className="plan-food-view"
      restoreFocusRef={restoreFocusRef}
      footer={
        !showMeals && foods.length === 0 ? (
          <div className="hp-form-actions">
            <span className="hp-form-spacer" />
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                onClose();
                onGoToAdd();
              }}
            >
              <Plus size={16} aria-hidden="true" />
              Add a food
            </button>
          </div>
        ) : showMeals ? (
          <div className="hp-form-actions plan-modal-actions">
            <span className="hp-form-spacer" />
            <button type="button" className="secondary-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="primary-btn" disabled={!selectedMeal || foodsInMeal(selectedMeal, foods).length === 0} onClick={addSavedMeal}>
              Add to {MEALS.find((m) => m.key === meal)?.label}
            </button>
          </div>
        ) : (
          <div className="hp-form-actions plan-modal-actions">
            <span className="hp-form-spacer" />
            <button type="button" className="secondary-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" form={formId} className="primary-btn" disabled={!selectedFood}>
              Add to {MEALS.find((m) => m.key === meal)?.label}
            </button>
          </div>
        )
      }
    >
        {showMeals ? (
          <div className="plan-modal-form">
            {switcher}
            {slotPicker}
            {meals.length === 0 ? (
              <p className="muted">No saved meals yet. Make one in Meals in the menu.</p>
            ) : (
              <>
                <label className="search-field">
                  <Search size={16} aria-hidden="true" />
                  <input
                    className="input"
                    type="search"
                    placeholder="Search saved meals"
                    aria-label="Search saved meals"
                    value={mealQuery}
                    onChange={(e) => setMealQuery(e.target.value)}
                  />
                </label>
                <ul className="plan-food-list" role="listbox" aria-label="Saved meals">
                  {mealChoices.inSlot.map(mealOption)}
                  {mealChoices.other.length > 0 && (
                    <li className="plan-meal-heading" role="presentation" aria-hidden="true">
                      Other meals
                    </li>
                  )}
                  {mealChoices.other.map(mealOption)}
                  {orderedMeals.length === 0 && <li className="muted small plan-food-none">No saved meals match.</li>}
                </ul>
                {selectedMeal && foodsInMeal(selectedMeal, foods).length === 0 && <p className="muted small">{selectedMeal.name} has no foods yet.</p>}
              </>
            )}
          </div>
        ) : foods.length === 0 ? (
          <div className="plan-modal-empty">
            <p className="muted">
              No saved foods yet. Scan a nutrition label or add a food with the plus button first, then arrange it here.
            </p>
          </div>
        ) : (
          <form id={formId} className="plan-modal-form" onSubmit={submit}>
            {switcher}
            {slotPicker}

            <label className="search-field">
              <Search size={16} aria-hidden="true" />
              <input
                className="input"
                type="search"
                placeholder="Search saved foods"
                aria-label="Search saved foods"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>

            <ul className="plan-food-list" role="listbox" aria-label="Saved foods">
              {filtered.map((f) => {
                const active = selectedFood?.id === f.id;
                return (
                  <li key={f.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      className={`plan-food-option ${active ? 'is-active' : ''}`}
                      onClick={() => {
                        setSelectedId(f.id);
                        setError(null);
                      }}
                    >
                      <span className="entry-name">{f.name}</span>
                      <span className="entry-meta">
                        {f.per.calories ?? '–'} kcal{f.servingSize ? ` per ${f.servingSize}` : ' per serving'}
                      </span>
                    </button>
                  </li>
                );
              })}
              {filtered.length === 0 && <li className="muted small plan-food-none">No saved foods match.</li>}
            </ul>

            {selectedFood && (
              <div className="amount-block">
                <div className="amount-row plan-modal-amount-row">
                  <label className="field plan-modal-amount-field">
                    <span className="field-label">Amount</span>
                    <input
                      className="input"
                      type="text"
                      inputMode="decimal"
                      value={amount}
                      onChange={(e) => {
                        setAmount(e.target.value);
                        setError(null);
                      }}
                    />
                  </label>
                  {selectedFood.servingGrams ? (
                    <Segmented<AmountMode>
                      label="Unit"
                      value={mode}
                      onChange={(next) => {
                        setMode(next);
                        setAmount(next === 'grams' ? String(selectedFood.servingGrams) : '1');
                      }}
                      options={[
                        { value: 'servings', label: 'Servings' },
                        { value: 'grams', label: 'Grams' },
                      ]}
                    />
                  ) : (
                    <span className="muted small">
                      {selectedFood.servingSize ? `1 serving = ${selectedFood.servingSize}` : 'Measured in servings'}
                    </span>
                  )}
                </div>

                {mode === 'servings' && (
                  <div className="chip-row">
                    {['0.5', '1', '1.5', '2'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className={`chip ${amount === preset ? 'is-active' : ''}`}
                        onClick={() => {
                          setAmount(preset);
                          setError(null);
                        }}
                      >
                        {preset}×
                      </button>
                    ))}
                  </div>
                )}

                <div className="amount-result" aria-live="polite">
                  {totals ? (
                    <>
                      <span className="amount-kcal">
                        {totals.calories != null ? totals.calories.toLocaleString() : '–'} <small>kcal</small>
                      </span>
                      <span className="amount-macros">
                        P {totals.protein ?? '–'} g · C {totals.carbs ?? '–'} g · F {totals.fat ?? '–'} g
                      </span>
                    </>
                  ) : (
                    <span className="muted small">Enter an amount to see totals.</span>
                  )}
                </div>
              </div>
            )}

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

          </form>
        )}
    </FullScreenView>
  );
};
