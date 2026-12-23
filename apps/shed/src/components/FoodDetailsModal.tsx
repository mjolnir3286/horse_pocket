import React, { useState } from 'react';
import { ChevronLeft, ListPlus, Pencil, Plus, Salad, Tag, Utensils } from 'lucide-react';
import { DetailRow, DetailSection, DetailSections, ModalSheet, SectionHeadAction, TrashDeleteButton, type NamedList } from '@hp/shared';
import { NUTRIENT_FIELDS, type NutrientKey } from '../lib/nutrition';
import { MEALS, type FoodItem, type Meal } from '../lib/storage';
import { foodTypeLabel, mealTagLabel, type FoodTags } from '../lib/tags';
import { barcodeFromField } from '../lib/foodBarcode';
import { mealSlotLabel, servingsIn, slotOf } from '../lib/meals';
import { dayKey, formatDay } from '../lib/dates';
import { TagFields } from './TagFields';
import { Segmented } from './Segmented';

export interface FoodEdit {
  name: string;
  servingSize: string;
  servingGrams: number | null;
  servingsPerContainer: number | null;
  barcode: string | null;
  per: FoodItem['per'];
  tags: FoodTags;
}

interface FoodDetailsModalProps {
  food: FoodItem;
  /** False for a food that was logged but is no longer saved: there is nothing to delete. */
  saved: boolean;
  tags: FoodTags;
  /** Meal type stored on the food, if any. Quick-log starts on it; otherwise on the time-of-day meal. */
  storedMeal: Meal | null;
  timeMeal: Meal;
  today: string;
  meals: readonly NamedList[];
  onClose: () => void;
  onQuickLog: (food: FoodItem, meal: Meal, servings: number) => void;
  onSaveFood: (food: FoodItem, edit: FoodEdit) => void;
  onAddToMeal: (food: FoodItem) => void;
  onDelete: (food: FoodItem) => void;
  restoreFocusRef?: React.RefObject<HTMLElement | null>;
}

const numStr = (n: number | null | undefined) => (n == null ? '' : String(n));
const toNum = (s: string): number | null => {
  const t = s.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

/** A food's details, like Stable's person card (#444): pinned header with Log, Pencil, Trash and the circle X; collapsible Nutrition, Tags & barcode, and Meals. */
export const FoodDetailsModal: React.FC<FoodDetailsModalProps> = ({
  food,
  saved,
  tags,
  storedMeal,
  timeMeal,
  today,
  meals,
  onClose,
  onQuickLog,
  onSaveFood,
  onAddToMeal,
  onDelete,
  restoreFocusRef,
}) => {
  const [mode, setMode] = useState<'view' | 'log' | 'edit'>('view');
  const [slot, setSlot] = useState<Meal>(storedMeal ?? timeMeal);
  const [servingsText, setServingsText] = useState('1');
  const [draft, setDraft] = useState(() => ({
    name: food.name,
    servingSize: food.servingSize,
    servingGrams: numStr(food.servingGrams),
    servingsPerContainer: numStr(food.servingsPerContainer),
    barcode: food.barcode ?? '',
    per: Object.fromEntries(NUTRIENT_FIELDS.map((f) => [f.key, numStr(food.per[f.key])])) as Record<NutrientKey, string>,
    tags,
  }));
  const [error, setError] = useState<string | null>(null);

  const inMeals = meals.filter((m) => m.itemIds.includes(food.id));
  const servingText = food.servingSize ? 'Per ' + food.servingSize : 'Per serving';
  const nutrients = NUTRIENT_FIELDS.filter((f) => food.per[f.key] != null);

  const servings = (() => {
    const n = Number(servingsText.trim().replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : null;
  })();

  const submitEdit = () => {
    const name = draft.name.trim();
    if (!name) return setError('Name is required.');
    const code = barcodeFromField(draft.barcode);
    if (!code.ok) return setError('Check the barcode.');
    const per = { ...food.per };
    for (const f of NUTRIENT_FIELDS) {
      const t = draft.per[f.key].trim();
      const n = t === '' ? null : toNum(t);
      if (t !== '' && n == null) return setError('Check the nutrient values.');
      per[f.key] = n;
    }
    onSaveFood(food, {
      name,
      servingSize: draft.servingSize.trim(),
      servingGrams: toNum(draft.servingGrams),
      servingsPerContainer: toNum(draft.servingsPerContainer),
      barcode: code.barcode,
      per,
      tags: draft.tags,
    });
    setMode('view');
  };

  const headActions =
    mode === 'view' ? (
      <span className="card-title-actions">
        <button type="button" className="ghost-btn icon-btn" aria-label={'Log ' + food.name} title="Log" onClick={() => { setError(null); setMode('log'); }}>
          <Plus size={18} aria-hidden="true" />
        </button>
        <button type="button" className="ghost-btn icon-btn" aria-label={'Edit ' + food.name} title="Edit" onClick={() => { setError(null); setMode('edit'); }}>
          <Pencil size={16} aria-hidden="true" />
        </button>
        {saved && <TrashDeleteButton label={'Delete ' + food.name} title="Delete" onClick={() => onDelete(food)} />}
      </span>
    ) : (
      <span className="card-title-actions">
        <button type="button" className="ghost-btn icon-btn" aria-label="Back to food details" title="Back" onClick={() => { setError(null); setMode('view'); }}>
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
      </span>
    );

  return (
    <ModalSheet
      open
      onClose={onClose}
      kicker={mode === 'log' ? 'Log food' : mode === 'edit' ? 'Edit food' : 'Food'}
      title={food.name}
      titleAside={headActions}
      dismissStyle="x"
      closeLabel="Close card"
      className="food-details-card"
      restoreFocusRef={restoreFocusRef}
    >
      {mode === 'view' && (
        <>
          <p className="muted small">
            {servingText}
            {' · '}
            {mealTagLabel(tags.meal)}
            {' · '}
            {foodTypeLabel(tags.type)}
          </p>
          <DetailSections>
            <DetailSection
              icon={<Salad size={17} />}
              title="Nutrition"
              count={nutrients.length + 1 + (food.servingGrams != null ? 1 : 0) + (food.servingsPerContainer != null ? 1 : 0)}
              action={<SectionHeadAction label="Edit nutrition" icon={<Pencil size={16} aria-hidden="true" />} onClick={() => setMode('edit')} />}
            >
              <DetailRow label="Serving size">{food.servingSize || '1 serving'}</DetailRow>
              {food.servingGrams != null && <DetailRow label="Serving weight">{food.servingGrams} g</DetailRow>}
              {food.servingsPerContainer != null && <DetailRow label="Servings per container">{food.servingsPerContainer}</DetailRow>}
              {nutrients.map((f) => (
                <DetailRow key={f.key} label={f.label}>
                  {food.per[f.key]} {f.unit}
                </DetailRow>
              ))}
            </DetailSection>
            <DetailSection
              icon={<Tag size={17} />}
              title="Tags & barcode"
              count={3 + (food.barcode ? 1 : 0)}
              action={<SectionHeadAction label="Edit tags & barcode" icon={<Pencil size={16} aria-hidden="true" />} onClick={() => setMode('edit')} />}
            >
              <DetailRow label="Meal type">{mealTagLabel(tags.meal)}</DetailRow>
              <DetailRow label="Food type">{foodTypeLabel(tags.type)}</DetailRow>
              <DetailRow label="Barcode">{food.barcode || '–'}</DetailRow>
              <DetailRow label="Last added">{formatDay(dayKey(new Date(food.lastUsedAt)), today)}</DetailRow>
            </DetailSection>
            <DetailSection
              icon={<Utensils size={17} />}
              title="Meals"
              count={inMeals.length}
              action={<SectionHeadAction label="Add to meal..." icon={<ListPlus size={16} aria-hidden="true" />} onClick={() => onAddToMeal(food)} />}
            >
              {inMeals.length === 0 ? (
                <p className="muted small">Not in any meal.</p>
              ) : (
                inMeals.map((m) => (
                  <DetailRow key={m.id} label={m.name}>
                    {mealSlotLabel(slotOf(m))} · {servingsIn(m, food.id)} {servingsIn(m, food.id) === 1 ? 'serving' : 'servings'}
                  </DetailRow>
                ))
              )}
            </DetailSection>
          </DetailSections>
        </>
      )}

      {mode === 'log' && (
        <form
          className="edit-entry-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (servings == null) return setError('Enter servings.');
            onQuickLog(food, slot, servings);
          }}
        >
          <Segmented label="Meal" value={slot} options={MEALS.map((m) => ({ value: m.key, label: m.label }))} onChange={setSlot} />
          <label className="field">
            <span className="field-label">Servings</span>
            <input className="input" inputMode="decimal" value={servingsText} onChange={(e) => setServingsText(e.target.value)} />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="hp-form-actions">
            <button type="submit" className="primary-btn">
              <Plus size={16} aria-hidden="true" /> Log to today
            </button>
          </div>
        </form>
      )}

      {mode === 'edit' && (
        <form
          className="edit-entry-form"
          onSubmit={(e) => {
            e.preventDefault();
            submitEdit();
          }}
        >
          <label className="field">
            <span className="field-label">Name</span>
            <input className="input" value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
          </label>
          <label className="field">
            <span className="field-label">Barcode (optional)</span>
            <input className="input" inputMode="numeric" autoComplete="off" maxLength={20} value={draft.barcode} onChange={(e) => setDraft((d) => ({ ...d, barcode: e.target.value }))} />
          </label>
          <div className="field-row">
            <label className="field grow">
              <span className="field-label">Serving size</span>
              <input className="input" value={draft.servingSize} onChange={(e) => setDraft((d) => ({ ...d, servingSize: e.target.value }))} />
            </label>
            <label className="field">
              <span className="field-label">Serving weight (g)</span>
              <input className="input" inputMode="decimal" value={draft.servingGrams} onChange={(e) => setDraft((d) => ({ ...d, servingGrams: e.target.value }))} />
            </label>
            <label className="field">
              <span className="field-label">Servings per container</span>
              <input className="input" inputMode="decimal" value={draft.servingsPerContainer} onChange={(e) => setDraft((d) => ({ ...d, servingsPerContainer: e.target.value }))} />
            </label>
          </div>
          <fieldset className="nutrient-fieldset">
            <legend className="field-label">Per serving</legend>
            <div className="nutrient-grid">
              {NUTRIENT_FIELDS.map((f) => (
                <label key={f.key} className={'field nutrient-field' + (f.key === 'calories' ? ' is-calories' : '')}>
                  <span className="field-label">
                    {f.label} <span className="unit">{f.unit}</span>
                  </span>
                  <input className="input" inputMode="decimal" value={draft.per[f.key]} onChange={(e) => setDraft((d) => ({ ...d, per: { ...d.per, [f.key]: e.target.value } }))} />
                </label>
              ))}
            </div>
          </fieldset>
          <TagFields value={draft.tags} onChange={(p) => setDraft((d) => ({ ...d, tags: { ...d.tags, ...p } }))} />
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="hp-form-actions">
            <button type="button" className="secondary-btn" onClick={() => { setError(null); setMode('view'); }}>Cancel</button>
            <button type="submit" className="primary-btn">Save food</button>
          </div>
        </form>
      )}
    </ModalSheet>
  );
};
