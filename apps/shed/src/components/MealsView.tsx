import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { Check, FileDown, ListPlus, Pencil, Plus, Share2, Trash2, Utensils, X } from 'lucide-react';
import {
  ActionMenu,
  ConfirmSheet,
  FullScreenView,
  ListImportButton,
  SelectionActionBar,
  cleanListName,
  createList,
  deleteList,
  findListByName,
  listFilename,
  parseSharedListImport,
  renameList,
  useBackToClose,
  useBodyScrollLock,
  useFocusTrap,
  useMultiSelect,
  saveTextFile,
  shareOrDownloadTextFile,
  type ListFile,
  type NamedList,
  type SharedList,
} from '@hp/shared';
import { newId } from '@hp/shared/ids';
import { MEALS, type FoodItem, type Meal } from '../lib/storage';
import { Segmented } from './Segmented';
import { MealFoodPicker } from './MealFoodPicker';
import {
  MEAL_LIST_TYPE,
  MEAL_SLOTS,
  foodsInMeal,
  mealFile,
  mealsInSlot,
  parseSharedMealFood,
  servingsIn,
  slotOf,
  type SharedMealFood,
} from '../lib/meals';

interface MealsViewProps {
  open: boolean;
  onClose: () => void;
  appId: string;
  appName: string;
  meals: readonly NamedList[];
  foods: readonly FoodItem[];
  initialSlot: Meal;
  onMealsChange: (next: NamedList[]) => void;
  /** A deleted meal, for the Undo toast. */
  onDeleted: (meal: NamedList, before: readonly NamedList[]) => void;
  onLog: (meal: NamedList) => void;
  onImport: (shared: SharedList<SharedMealFood>) => void;
  onServings: (mealId: string, foodId: string, servings: number) => void;
  onRemoveFoods: (mealId: string, foodIds: string[]) => void;
  /** Adds saved foods to one meal from the meal's Add food picker, at 1 serving each. */
  onAddFoodsToMeal: (mealId: string, foodIds: string[]) => void;
  onAddFoodsToMeals: (foodIds: string[]) => void;
  onOpenFood: (food: FoodItem, trigger: HTMLElement) => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

const DUPLICATE = 'There’s already a meal with that name.';
const fmt = (n: number) => String(Math.round(n * 100) / 100);

/** Inline rename, like the shared lists manager: input, checkmark to save, X to cancel. */
function RenameField({ meal, meals, onSave, onCancel, className }: { meal: NamedList; meals: readonly NamedList[]; onSave: (n: string) => void; onCancel: () => void; className?: string }) {
  const [name, setName] = useState(meal.name);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);
  const clean = cleanListName(name);
  const clash = findListByName(meals, clean, meal.category);
  const duplicate = !!clash && clash.id !== meal.id;
  const valid = !!clean && !duplicate;
  const save = () => {
    if (!valid) return;
    if (clean !== meal.name) onSave(clean);
    else onCancel();
  };
  return (
    <div className={'hp-list-rename' + (className ? ' ' + className : '')}>
      <div className="hp-list-rename-line">
        <input
          ref={inputRef}
          className="hp-input"
          value={name}
          maxLength={60}
          aria-label={'Name of meal ' + meal.name}
          aria-invalid={duplicate ? true : undefined}
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              save();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              e.nativeEvent.stopImmediatePropagation();
              onCancel();
            }
          }}
        />
        <button type="button" className="ghost-btn icon-btn" aria-label="Save name" title="Save name" disabled={!valid} onClick={save}>
          <Check size={18} aria-hidden="true" />
        </button>
        <button type="button" className="ghost-btn icon-btn" aria-label="Cancel rename" title="Cancel rename" onClick={onCancel}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      {duplicate && <p className="hp-form-error">{DUPLICATE}</p>}
    </div>
  );
}

function ServingsField({ meal, food, onServings }: { meal: NamedList; food: FoodItem; onServings: (n: number) => void }) {
  const saved = servingsIn(meal, food.id);
  const [text, setText] = useState(fmt(saved));
  // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
  useEffect(() => setText(fmt(saved)), [saved]);
  const commit = () => {
    const n = Number(text.trim().replace(',', '.'));
    if (Number.isFinite(n) && n > 0) onServings(n);
    else setText(fmt(saved));
  };
  return (
    <label className="shed-meal-servings">
      <input
        className="input"
        inputMode="decimal"
        value={text}
        aria-label={'Servings of ' + food.name}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
          }
        }}
      />
      <span className="muted small" aria-hidden="true">
        srv
      </span>
    </label>
  );
}

/** One meal, full screen: name, Log, Pencil, Share, Save file, and a circle X in the pinned header. */
function MealDetail({
  meal,
  meals,
  foods,
  appId,
  onClose,
  onRename,
  onLog,
  onServings,
  onRemoveFoods,
  onAddFoodsToMeal,
  onAddFoodsToMeals,
  onOpenFood,
}: {
  meal: NamedList;
  meals: readonly NamedList[];
  foods: readonly FoodItem[];
  appId: string;
  onClose: () => void;
  onRename: (name: string) => void;
  onLog: () => void;
  onServings: (foodId: string, servings: number) => void;
  onRemoveFoods: (foodIds: string[]) => void;
  onAddFoodsToMeal: (foodIds: string[]) => void;
  onAddFoodsToMeals: (foodIds: string[]) => void;
  onOpenFood: (food: FoodItem, trigger: HTMLElement) => void;
}) {
  const titleId = useId();
  const viewRef = useRef<HTMLDivElement>(null);
  const [renaming, setRenaming] = useState(false);
  const [picking, setPicking] = useState(false);
  const addFoodRef = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState<string | null>(null);
  const select = useMultiSelect();
  const items = foodsInMeal(meal, foods);
  const { prune, exit } = select;
  useFocusTrap(true, viewRef, onClose, viewRef);
  useBodyScrollLock(true);
  useBackToClose(true, onClose);
  useEffect(() => prune(items.map((f) => f.id)), [items.length, prune]); // eslint-disable-line react-hooks/exhaustive-deps

  // Escape closes only this view (or cancels its rename), not the Meals screen underneath.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.querySelector('.hp-action-menu, .hp-confirm-bar')) return;
      if (picking) {
        // Escape in the Add food picker's search clears the text first; otherwise it closes only the picker.
        const target = event.target;
        if (target instanceof HTMLInputElement && target.type === 'search' && target.value !== '' && target.closest('.shed-meal-food-picker')) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        setPicking(false);
        return;
      }
      const focused = document.activeElement;
      const dialog = focused instanceof Element ? focused.closest('[role="dialog"], [role="alertdialog"]') : null;
      if (dialog && dialog !== viewRef.current) return;
      if (select.active) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (renaming) setRenaming(false);
      else onClose();
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [renaming, onClose, select.active, picking]);

  const mealExportFile = (): ListFile | null => {
    try {
      const file = mealFile(meal, foods, appId);
      return { filename: listFilename(appId, meal.name), text: JSON.stringify(file, null, 2), title: meal.name };
    } catch {
      setError('The file couldn’t be created.');
      return null;
    }
  };
  // Share opens the share sheet directly; Save file downloads. No Save file / Share panel.
  const share = () => {
    setError(null);
    const file = mealExportFile();
    if (file) void shareOrDownloadTextFile(file);
  };
  const save = () => {
    setError(null);
    const file = mealExportFile();
    if (file) saveTextFile(file);
  };

  return (
    <>
      <div ref={viewRef} className="hp-fs-view hp-list-detail shed-meal-detail" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="hp-fs-header hp-list-detail-header">
          {renaming ? (
            <>
              <h2 id={titleId} className="visually-hidden">
                {meal.name}
              </h2>
              <RenameField
                meal={meal}
                meals={mealsInSlot(meals, slotOf(meal))}
                className="hp-list-detail-rename"
                onSave={(name) => {
                  onRename(name);
                  setRenaming(false);
                }}
                onCancel={() => setRenaming(false)}
              />
            </>
          ) : (
            <>
              <h2 id={titleId} className="hp-fs-title hp-list-detail-title" title={meal.name}>
                {meal.name}
              </h2>
              <div className="hp-fs-header-actions hp-list-detail-actions">
                <button type="button" className="ghost-btn icon-btn" aria-label="Log meal" title="Log meal" disabled={items.length === 0} onClick={onLog}>
                  <Utensils size={18} aria-hidden="true" />
                </button>
                <button type="button" className="ghost-btn icon-btn" aria-label="Rename meal" title="Rename meal" onClick={() => setRenaming(true)}>
                  <Pencil size={18} aria-hidden="true" />
                </button>
                <button type="button" className="ghost-btn icon-btn" aria-label="Share meal" title="Share meal" onClick={share}>
                  <Share2 size={18} aria-hidden="true" />
                </button>
                <button type="button" className="ghost-btn icon-btn" aria-label="Save meal file" title="Save file" onClick={save}>
                  <FileDown size={18} aria-hidden="true" />
                </button>
                <button type="button" className="sheet-close-x" aria-label="Close" title="Close" onClick={onClose}>
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            </>
          )}
        </div>
        <div className="hp-fs-body">
          {error && (
            <p className="hp-form-error" role="status">
              {error}
            </p>
          )}
          {!select.active && (
            <div className="shed-meal-add-row">
              <button ref={addFoodRef} type="button" className="secondary-btn shed-meal-add-btn" onClick={() => setPicking(true)}>
                <Plus size={16} aria-hidden="true" /> Add food
              </button>
            </div>
          )}
          {items.length === 0 ? (
            <p className="muted">No foods in this meal yet.</p>
          ) : (
            <ul className="hp-item-manager-list hp-list-manager-list" aria-label={'Foods in ' + meal.name}>
              {items.map((food) => (
                <li key={food.id} className="hp-item-manager-row hp-list-manager-row shed-food-row" {...select.itemProps(food.id)}>
                  <div className="hp-item-manager-line hp-list-manager-line">
                    <button type="button" className="hp-list-manager-open shed-food-open" onClick={(e) => onOpenFood(food, e.currentTarget)}>
                      <span className="hp-list-manager-name">{food.name}</span>
                    </button>
                    <ServingsField meal={meal} food={food} onServings={(n) => onServings(food.id, n)} />
                    <ActionMenu
                      label={'More actions for ' + food.name}
                      items={[
                        { label: 'Add to meal...', icon: ListPlus, onSelect: () => onAddFoodsToMeals([food.id]) },
                        { label: 'Remove from meal', icon: Trash2, danger: true, onSelect: () => onRemoveFoods([food.id]) },
                      ]}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {picking && (
        <MealFoodPicker
          open
          meal={meal}
          foods={foods}
          onClose={() => setPicking(false)}
          onAdd={(ids) => {
            onAddFoodsToMeal(ids);
            setPicking(false);
          }}
          restoreFocusRef={addFoodRef}
        />
      )}
      <SelectionActionBar
        count={select.count}
        onExit={exit}
        primaryLabel="Add to meal..."
        onPrimary={() => onAddFoodsToMeals(select.selectedIds)}
        removeLabel="Remove from meal"
        onRemove={() => {
          onRemoveFoods(select.selectedIds);
          exit();
        }}
      />
    </>
  );
}

/** Meals from the side menu (#444): slot tabs, New meal, Import, and a ⋮ menu on each meal (Log meal, Rename, Share, Delete). */
export function MealsView(props: MealsViewProps) {
  const { open, onClose, appId, appName, meals, foods, initialSlot, onMealsChange, onDeleted, onLog, onImport, restoreFocusRef } = props;
  const [slot, setSlot] = useState<Meal>(initialSlot);
  const [name, setName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [doomed, setDoomed] = useState<NamedList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = mealsInSlot(meals, slot);
  const opened = open && openId ? (meals.find((m) => m.id === openId) ?? null) : null;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
    if (open) setSlot(initialSlot);
    else {
      setOpenId(null);
      setRenamingId(null);
      setDoomed(null);
      setName('');
      setError(null);
    }
  }, [open, initialSlot]);

  const clean = cleanListName(name);
  const clash = clean ? findListByName(meals, clean, slot) : undefined;
  const add = () => {
    if (!clean || clash) return;
    const made = createList(meals, clean, { id: newId(), category: slot });
    if (made) onMealsChange(made.lists);
    setName('');
  };

  const mealExportFile = (meal: NamedList): ListFile | null => {
    try {
      const file = mealFile(meal, foods, appId);
      return { filename: listFilename(appId, meal.name), text: JSON.stringify(file, null, 2), title: meal.name };
    } catch {
      setError('The file couldn’t be created.');
      return null;
    }
  };
  // Share opens the share sheet directly; Save file downloads. No Save file / Share panel under the meal.
  const share = (meal: NamedList) => {
    setError(null);
    const file = mealExportFile(meal);
    if (file) void shareOrDownloadTextFile(file);
  };
  const save = (meal: NamedList) => {
    setError(null);
    const file = mealExportFile(meal);
    if (file) saveTextFile(file);
  };

  return (
    <>
      <FullScreenView open={open} onClose={onClose} kicker="Menu" title="Meals" className="hp-item-manager hp-item-manager-full hp-list-manager shed-meals-view" layout="chrome" restoreFocusRef={restoreFocusRef}>
        <Segmented<Meal>
          label="Meal"
          hideLabel
          value={slot}
          onChange={(s) => {
            setSlot(s);
            setRenamingId(null);
          }}
          options={MEALS.map((m) => ({ value: m.key, label: m.label }))}
        />
        <div className="hp-item-manager-add">
          <div className="hp-item-manager-line">
            <input
              className="hp-input"
              value={name}
              maxLength={60}
              placeholder="New meal"
              aria-label="New meal"
              autoComplete="off"
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  add();
                }
              }}
            />
            <button type="button" className="secondary-btn hp-item-manager-add-btn" onClick={add} disabled={!clean || !!clash}>
              <Plus size={16} aria-hidden="true" /> Add
            </button>
          </div>
          {clash && <p className="hp-form-error">{DUPLICATE}</p>}
        </div>
        <div className="hp-list-manager-tools">
          <ListImportButton
            onText={(text) => {
              const result = parseSharedListImport(text, { app: appId, appName, listType: MEAL_LIST_TYPE, parseItem: parseSharedMealFood, categories: MEAL_SLOTS });
              if (!result.ok) return { ok: false, message: result.error };
              onImport(result.list.category === undefined ? { ...result.list, category: slot } : result.list);
              return { ok: true, message: 'Imported “' + result.list.name + '”.' };
            }}
          />
          {error && !opened && (
            <p className="hp-form-error" role="status">
              {error}
            </p>
          )}
        </div>
        {shown.length === 0 ? (
          <p className="muted">No meals yet.</p>
        ) : (
          <ul className="hp-item-manager-list hp-list-manager-list" aria-label={MEALS.find((m) => m.key === slot)?.label + ' meals'}>
            {shown.map((meal) => (
              <li key={meal.id} className="hp-item-manager-row hp-list-manager-row">
                {renamingId === meal.id ? (
                  <RenameField
                    meal={meal}
                    meals={shown}
                    onSave={(n) => {
                      onMealsChange(renameList(meals, meal.id, n));
                      setRenamingId(null);
                    }}
                    onCancel={() => setRenamingId(null)}
                  />
                ) : (
                  <div className="hp-item-manager-line hp-list-manager-line">
                    <button type="button" className="hp-list-manager-open" onClick={() => setOpenId(meal.id)}>
                      <span className="hp-list-manager-name">{meal.name}</span>
                    </button>
                    <ActionMenu
                      label={'More actions for ' + meal.name}
                      items={[
                        { label: 'Log meal', icon: Utensils, disabled: foodsInMeal(meal, foods).length === 0, onSelect: () => onLog(meal) },
                        { label: 'Rename', icon: Pencil, onSelect: () => setRenamingId(meal.id) },
                        { label: 'Share', icon: Share2, onSelect: () => share(meal) },
                        { label: 'Save file', icon: FileDown, onSelect: () => save(meal) },
                        { label: 'Delete', icon: Trash2, danger: true, onSelect: () => setDoomed(meal) },
                      ]}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </FullScreenView>
      {opened && (
        <MealDetail
          meal={opened}
          meals={meals}
          foods={foods}
          appId={appId}
          onClose={() => setOpenId(null)}
          onRename={(n) => onMealsChange(renameList(meals, opened.id, n))}
          onLog={() => onLog(opened)}
          onServings={(foodId, s) => props.onServings(opened.id, foodId, s)}
          onRemoveFoods={(ids) => props.onRemoveFoods(opened.id, ids)}
          onAddFoodsToMeal={(ids) => props.onAddFoodsToMeal(opened.id, ids)}
          onAddFoodsToMeals={props.onAddFoodsToMeals}
          onOpenFood={props.onOpenFood}
        />
      )}
      <ConfirmSheet
        open={open && doomed !== null}
        title={'Delete “' + (doomed?.name ?? '') + '”?'}
        onCancel={() => setDoomed(null)}
        onConfirm={() => {
          if (doomed) {
            onMealsChange(deleteList(meals, doomed.id));
            onDeleted(doomed, meals);
          }
          setDoomed(null);
        }}
      />
    </>
  );
}
