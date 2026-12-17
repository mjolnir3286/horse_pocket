import React, { useId, useRef, useState } from 'react';
import { NotebookPen, Utensils } from 'lucide-react';
import { useFocusTrap } from '@hp/shared';
import type { JournalEntry, JournalForm } from '../lib/journal';
import type { FoodItem, LogEntry, Meal } from '../lib/storage';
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
 * The sheet behind the + button: choose Food or Journal, then fill in that form. Escape closes it. Cancel on
 * Add food closes it; Cancel on Add to journal goes back to the choice when it came from there (#260).
 */
export const AddSheet: React.FC<AddSheetProps> = ({ flow, onStep, today, defaultMeal, foods, log, journalEntries, onAddFood, onAddJournal, onClose, onEarn, restoreFocusRef }) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  /** Where focus goes when the trap resumes after the camera closes: the button that opened it. */
  const returnRef = useRef<HTMLElement | null>(null);

  // The full-screen camera runs its own focus trap, so this one pauses while it is open.
  useFocusTrap(!cameraOpen, dialogRef, onClose, returnRef.current ? returnRef : dialogRef, restoreFocusRef);

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        ref={dialogRef}
        className="modal-sheet add-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-header">
          <h2 id={titleId} className="sheet-title">
            {TITLES[flow.step]}
          </h2>
        </div>

        {flow.step === 'choose' && (
          <div className="add-choices" role="group" aria-label="What to add">
            <button type="button" className="card add-choice" onClick={() => onStep({ step: 'food' })}>
              <Utensils size={22} aria-hidden="true" />
              <span>Food</span>
            </button>
            <button type="button" className="card add-choice" onClick={() => onStep({ step: 'journal', back: true })}>
              <NotebookPen size={22} aria-hidden="true" />
              <span>Journal</span>
            </button>
            <button type="button" className="secondary-btn wide" onClick={onClose}>
              Cancel
            </button>
          </div>
        )}

        {flow.step === 'food' && (
          <AddView
            today={today}
            defaultMeal={flow.meal ?? defaultMeal}
            initialDate={flow.date}
            initial={flow.initial}
            foods={foods}
            log={log}
            onAdd={onAddFood}
            onCancel={onClose}
            onEarn={onEarn}
            onCameraOpenChange={(open, returnTo) => {
              returnRef.current = returnTo;
              setCameraOpen(open);
            }}
          />
        )}

        {flow.step === 'journal' && <JournalAddForm initial={flow.initial} journalEntries={journalEntries} onAdd={onAddJournal} onCancel={flow.back ? () => onStep({ step: 'choose' }) : onClose} />}
      </div>
    </div>
  );
};
