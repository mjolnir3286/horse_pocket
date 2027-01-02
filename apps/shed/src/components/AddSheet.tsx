import React, { useEffect, useId, useRef, useState } from 'react';
import { Eraser, NotebookPen, Save, Utensils } from 'lucide-react';
import { FullScreenView, ModalSheet, useBodyScrollLock } from '@hp/shared';
import { emptyJournalForm, type JournalEntry, type JournalForm, type JournalType } from '../lib/journal';
import { MEALS, type FoodItem, type LogEntry, type Meal } from '../lib/storage';
import { AddView, type AddInitial, type AddPayload } from './AddView';
import { JournalAddForm } from './JournalAddForm';

export type AddFlow =
  | { step: 'choose' }
  | { step: 'journal-type' }
  | { step: 'food'; meal?: Meal; date?: string; initial?: AddInitial }
  | { step: 'journal'; initial: JournalForm; back?: boolean };

interface AddSheetProps {
  flow: AddFlow;
  onStep: (flow: AddFlow) => void;
  today: string;
  defaultMeal: Meal;
  foods: FoodItem[];
  log: readonly LogEntry[];
  journalEntries: readonly JournalEntry[];
  journalTypes: readonly JournalType[];
  onAddFood: (payload: AddPayload) => void;
  onAddJournal: (entry: JournalEntry) => void;
  onClose: () => void;
  onEarn?: (id: string) => void;
  restoreFocusRef?: React.RefObject<HTMLElement | null>;
}

const TITLES = { choose: 'Add', 'journal-type': 'Add to journal', food: 'Add food', journal: 'Add to journal' } as const;

let inPopState = false;
if (typeof window !== 'undefined') {
  window.addEventListener(
    'popstate',
    () => {
      inPopState = true;
      setTimeout(() => {
        inPopState = false;
      }, 0);
    },
    true
  );
}

export const AddSheet: React.FC<AddSheetProps> = ({
  flow,
  onStep,
  today,
  defaultMeal,
  foods,
  log,
  journalEntries,
  journalTypes,
  onAddFood,
  onAddJournal,
  onClose,
  onEarn,
  restoreFocusRef,
}) => {
  const foodFormId = useId();
  const journalFormId = useId();
  const journalClearRef = useRef<(() => void) | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const startMeal = flow.step === 'food' ? (flow.initial?.meal ?? flow.meal ?? defaultMeal) : defaultMeal;
  const [foodMealLabel, setFoodMealLabel] = useState(() => MEALS.find((m) => m.key === startMeal)?.label ?? '');
  const [logToDay, setLogToDay] = useState(true);
  useBodyScrollLock(true);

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
        onClose={() => (inPopState ? onStep({ step: 'choose' }) : onClose())}
        kicker="Shed"
        title={TITLES['journal-type']}
        dismissStyle="x"
        className="add-sheet"
        restoreFocusRef={restoreFocusRef}
      >
        <div className="add-choices" role="group" aria-label="Type of entry">
          {journalTypes.map((k) => (
            <button
              key={k.id}
              type="button"
              className="card add-choice"
              onClick={() => onStep({ step: 'journal', initial: emptyJournalForm(k.id), back: true })}
            >
              <span className="jr-dot jr-hue" style={{ ['--jr-h' as string]: String(k.hue) }} aria-hidden="true" />
              <span>{k.name}</span>
            </button>
          ))}
        </div>
        <button type="button" className="secondary-btn" onClick={() => onStep({ step: 'choose' })}>
          Back
        </button>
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

  const type = journalTypes.find((t) => t.id === flow.initial.typeId) ?? journalTypes[0];
  const leaveJournal = flow.back ? () => onStep({ step: 'journal-type' }) : onClose;
  return (
    <FullScreenView
      key={flow.step}
      open
      onClose={leaveJournal}
      title={type?.name ?? TITLES.journal}
      className="add-journal-view"
      restoreFocusRef={restoreFocusRef}
      headerActions={
        <>
          <button type="button" className="ghost-btn icon-btn" aria-label="Clear form" title="Clear form" onClick={() => journalClearRef.current?.()}>
            <Eraser size={18} aria-hidden="true" />
          </button>
          <button type="submit" form={journalFormId} className="ghost-btn icon-btn" aria-label="Save" title="Save">
            <Save size={18} aria-hidden="true" />
          </button>
          <button type="button" className="ghost-btn" aria-label="Cancel" title="Cancel" onClick={leaveJournal}>
            Cancel
          </button>
        </>
      }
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
      {type ? (
        <JournalAddForm formId={journalFormId} initial={flow.initial} type={type} types={journalTypes} journalEntries={journalEntries} onAdd={onAddJournal} clearRef={journalClearRef} />
      ) : (
        <p className="muted">Add a journal type first.</p>
      )}
    </FullScreenView>
  );
};
