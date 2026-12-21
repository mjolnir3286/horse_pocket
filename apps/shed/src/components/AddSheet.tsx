import React, { useEffect, useId, useState } from 'react';
import { NotebookPen, Utensils } from 'lucide-react';
import { FullScreenView, ModalSheet } from '@hp/shared';
import type { JournalEntry, JournalForm } from '../lib/journal';
import { MEALS, type FoodItem, type LogEntry, type Meal } from '../lib/storage';
import { AddView, type AddInitial, type AddPayload } from './AddView';
import { JournalAddForm } from './JournalAddForm';

/** Where the + button's sheet is. Food and Journal can also be opened straight to a form (a meal's +, Log again). */
export type AddFlow =
  | { step: 'choose' }
  | { step: 'food'; meal?: Meal; date?: string; initial?: AddInitial }
  /** `back`: opened from the choose step, so Cancel returns there (#260). */
  | { step: 'journal'; initial?: JournalForm; back?: boolean };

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
  onClose: () => void;
  /** Achievements (#128). */
  onEarn?: (id: string) => void;
  restoreFocusRef?: React.RefObject<HTMLElement | null>;
}

const TITLES = { choose: 'Add', food: 'Add food', journal: 'Add to journal' } as const;

/**
 * The flow behind the + button: a small popup with a pinned circle X to choose Food or Journal, then that form as a
 * full-screen view with a pinned `←` and pinned Cancel / Add buttons (#404). Escape closes it. Cancel on
 * Add food closes it; Cancel on Add to journal goes back to the choice when it came from there (#260).
 */
export const AddSheet: React.FC<AddSheetProps> = ({ flow, onStep, today, defaultMeal, foods, log, journalEntries, onAddFood, onAddJournal, onClose, onEarn, restoreFocusRef }) => {
  const foodFormId = useId();
  const journalFormId = useId();
  const [cameraOpen, setCameraOpen] = useState(false);
  // Starts as the meal AddView starts on, so the pinned Add button never flashes an empty label.
  const startMeal = flow.step === 'food' ? (flow.initial?.meal ?? flow.meal ?? defaultMeal) : defaultMeal;
  const [foodMealLabel, setFoodMealLabel] = useState(() => MEALS.find((m) => m.key === startMeal)?.label ?? '');
  /** False while Add to journal is still asking for the entry type. */
  const [journalFormShown, setJournalFormShown] = useState(Boolean(flow.step === 'journal' && flow.initial));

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
      <ModalSheet open onClose={onClose} kicker="Shed" title={TITLES.choose} dismissStyle="x" className="add-sheet" restoreFocusRef={restoreFocusRef}>
        <div className="add-choices" role="group" aria-label="What to add">
          <button type="button" className="card add-choice" onClick={() => onStep({ step: 'food' })}>
            <Utensils size={22} aria-hidden="true" />
            <span>Food</span>
          </button>
          <button type="button" className="card add-choice" onClick={() => onStep({ step: 'journal', back: true })}>
            <NotebookPen size={22} aria-hidden="true" />
            <span>Journal</span>
          </button>
        </div>
      </ModalSheet>
    );
  }

  if (flow.step === 'food') {
    return (
      <FullScreenView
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
              Add to {foodMealLabel}
            </button>
          </div>
        }
      >
        <AddView
          formId={foodFormId}
          onMealLabelChange={setFoodMealLabel}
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

  const cancelJournal = flow.back ? () => onStep({ step: 'choose' }) : onClose;
  return (
    <FullScreenView
      open
      onClose={onClose}
      title={TITLES.journal}
      className="add-journal-view"
      restoreFocusRef={restoreFocusRef}
      footer={
        journalFormShown ? (
          <div className="hp-form-actions">
            <span className="hp-form-spacer" />
            <button type="button" className="secondary-btn" onClick={cancelJournal}>
              Cancel
            </button>
            <button type="submit" form={journalFormId} className="primary-btn">
              Add
            </button>
          </div>
        ) : undefined
      }
    >
      <JournalAddForm
        formId={journalFormId}
        initial={flow.initial}
        journalEntries={journalEntries}
        onAdd={onAddJournal}
        onCancel={cancelJournal}
        onFormShownChange={setJournalFormShown}
      />
    </FullScreenView>
  );
};
