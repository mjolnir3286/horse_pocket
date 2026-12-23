import React, { useEffect, useId, useState } from 'react';
import { MessageSquareText, NotebookPen, Pill, Plus, StickyNote, Utensils } from 'lucide-react';
import type { NamedList } from '@hp/shared';
import { FullScreenView, ModalSheet, useBodyScrollLock } from '@hp/shared';
import { emptyJournalForm, JOURNAL_KINDS, type JournalEntry, type JournalForm, type JournalKind } from '../lib/journal';
import { MEALS, type FoodItem, type LogEntry, type Meal } from '../lib/storage';
import { AddView, type AddInitial, type AddPayload } from './AddView';
import { JournalAddForm } from './JournalAddForm';

/** Where the + button's sheet is. Food and Journal can also be opened straight to a form (a meal's +, Log again). */
export type AddFlow =
  | { step: 'choose' }
  /** The 3-option journal type chooser, a short popup like the Add chooser. */
  | { step: 'journal-type' }
  | { step: 'food'; meal?: Meal; date?: string; initial?: AddInitial }
  /** `back`: opened from + > Journal, so `←`, Cancel, and Back return to the journal type chooser. */
  | { step: 'journal'; initial: JournalForm; back?: boolean };

interface AddSheetProps {
  flow: AddFlow;
  onStep: (flow: AddFlow) => void;
  today: string;
  defaultMeal: Meal;
  foods: FoodItem[];
  log: readonly LogEntry[];
  journalEntries: readonly JournalEntry[];
  onAddFood: (payload: AddPayload) => void;
  onAddJournal: (entry: JournalEntry) => void;
  /** Saved meals (#444): one tap logs a whole meal to the day being added to. */
  meals: readonly NamedList[];
  onLogMeal: (meal: NamedList) => void;
  onClose: () => void;
  /** Achievements (#128). */
  onEarn?: (id: string) => void;
  restoreFocusRef?: React.RefObject<HTMLElement | null>;
}

const TITLES = { choose: 'Add', 'journal-type': 'Add to journal', food: 'Add food', journal: 'Add to journal' } as const;
const KIND_ICONS = { medication: Pill, thoughts: MessageSquareText, note: StickyNote } as const;

/** True while a popstate (Android Back, or the browser Back button) is being handled, so a sheet can tell Back from its X. */
let inPopState = false;
if (typeof window !== 'undefined') {
  window.addEventListener(
    'popstate',
    () => {
      inPopState = true;
      // Cleared after this task's microtasks, since the sheet's close can run in a microtask after popstate.
      setTimeout(() => {
        inPopState = false;
      }, 0);
    },
    true
  );
}

/**
 * The flow behind the + button: short popups with a pinned circle X to choose Food or Journal, then (for Journal)
 * Medication, Thoughts, or Note, then that form as a full-screen view with a pinned `←` and pinned Cancel / Add
 * buttons (#404). Escape and the X close it. Back steps back one popup at a time: journal form > journal type
 * chooser > Add chooser > closed. Cancel on Add food closes it.
 */
export const AddSheet: React.FC<AddSheetProps> = ({ flow, onStep, today, defaultMeal, foods, log, journalEntries, onAddFood, onAddJournal, meals, onLogMeal, onClose, onEarn, restoreFocusRef }) => {
  const foodFormId = useId();
  const journalFormId = useId();
  const [cameraOpen, setCameraOpen] = useState(false);
  // Starts as the meal AddView starts on, so the pinned Add button never flashes an empty label.
  const startMeal = flow.step === 'food' ? (flow.initial?.meal ?? flow.meal ?? defaultMeal) : defaultMeal;
  const [foodMealLabel, setFoodMealLabel] = useState(() => MEALS.find((m) => m.key === startMeal)?.label ?? '');
  const [logToDay, setLogToDay] = useState(true);
  // Keeps the page locked while one overlay swaps for the next between steps.
  useBodyScrollLock(true);

  // The full-screen camera has its own focus trap, but both listen for Escape on the document, so while it is open
  // Escape is caught first and closes only the camera.
  useEffect(() => {
    if (!cameraOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setCameraOpen(false);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [cameraOpen]);

  if (flow.step === 'choose') {
    return (
      <ModalSheet key={flow.step} open onClose={onClose} kicker="Shed" title={TITLES.choose} dismissStyle="x" className="add-sheet" restoreFocusRef={restoreFocusRef}>
        <div className="add-choices" role="group" aria-label="What to add">
          <button type="button" className="card add-choice" onClick={() => onStep({ step: 'food' })}>
            <Utensils size={22} aria-hidden="true" />
            <span>Food</span>
          </button>
          <button type="button" className="card add-choice" onClick={() => onStep({ step: 'journal-type' })}>
            <NotebookPen size={22} aria-hidden="true" />
            <span>Journal</span>
          </button>
        </div>
      </ModalSheet>
    );
  }

  if (flow.step === 'journal-type') {
    return (
      <ModalSheet
        key={flow.step}
        open
        // Back returns to the Add chooser; the X, Escape, and a backdrop tap close the whole sheet.
        onClose={() => (inPopState ? onStep({ step: 'choose' }) : onClose())}
        kicker="Shed"
        title={TITLES['journal-type']}
        dismissStyle="x"
        className="add-sheet"
        restoreFocusRef={restoreFocusRef}
      >
        <div className="add-choices" role="group" aria-label="Type of entry">
          {JOURNAL_KINDS.map((k) => {
            const Icon = KIND_ICONS[k.key];
            return (
              <button
                key={k.key}
                type="button"
                className="card add-choice"
                onClick={() => onStep({ step: 'journal', initial: emptyJournalForm(k.key as JournalKind), back: true })}
              >
                <Icon size={22} aria-hidden="true" />
                <span>{k.label}</span>
              </button>
            );
          })}
        </div>
      </ModalSheet>
    );
  }

  if (flow.step === 'food') {
    return (
      <FullScreenView
        key={flow.step}
        open
        onClose={onClose}
        title={TITLES.food}
        className="add-food-view"
        restoreFocusRef={restoreFocusRef}
        footer={
          <div className="hp-form-actions">
            <span className="hp-form-spacer" />
            <button type="button" className="secondary-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" form={foodFormId} className="primary-btn">
              {logToDay ? 'Add to ' + foodMealLabel : 'Save food'}
            </button>
          </div>
        }
      >
        {meals.length > 0 && (
          <div className="shed-meal-shortcuts" role="group" aria-label="Log a meal">
            <Utensils size={16} aria-hidden="true" className="shed-meal-shortcuts-icon" />
            <div className="shed-meal-shortcuts-scroll hp-chip-scroll">
              {meals.map((meal) => (
                <button key={meal.id} type="button" className="chip shed-meal-chip" aria-label={'Log meal ' + meal.name} title={'Log meal ' + meal.name} onClick={() => onLogMeal(meal)}>
                  <Plus size={14} aria-hidden="true" />
                  <span>{meal.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <AddView
          formId={foodFormId}
          onMealLabelChange={setFoodMealLabel}
          onLogToDayChange={setLogToDay}
          today={today}
          defaultMeal={flow.meal ?? defaultMeal}
          initialDate={flow.date}
          initial={flow.initial}
          foods={foods}
          log={log}
          onAdd={onAddFood}
          onEarn={onEarn}
          cameraOpen={cameraOpen}
          onCameraOpenChange={setCameraOpen}
        />
      </FullScreenView>
    );
  }

  const leaveJournal = flow.back ? () => onStep({ step: 'journal-type' }) : onClose;
  return (
    <FullScreenView
      key={flow.step}
      open
      onClose={leaveJournal}
      title={TITLES.journal}
      className="add-journal-view"
      restoreFocusRef={restoreFocusRef}
      footer={
        <div className="hp-form-actions">
          <span className="hp-form-spacer" />
          <button type="button" className="secondary-btn" onClick={leaveJournal}>
            Cancel
          </button>
          <button type="submit" form={journalFormId} className="primary-btn">
            Add
          </button>
        </div>
      }
    >
      <JournalAddForm formId={journalFormId} initial={flow.initial} journalEntries={journalEntries} onAdd={onAddJournal} />
    </FullScreenView>
  );
};
