import type { ReactNode, RefObject } from 'react';
import { ModalSheet } from './ModalSheet.tsx';

export interface ConfirmSheetProps {
  open: boolean;
  title: string;
  /** What will happen, such as "This deletes the whole question bank and its quizzes." */
  message: ReactNode;
  /** Defaults to "Delete". */
  confirmLabel?: string;
  /** Defaults to "Cancel". */
  cancelLabel?: string;
  /** Styles the confirm button as a danger button. Defaults to `true`. */
  danger?: boolean;
  onConfirm: () => void;
  /** Also called by the circle X, Escape, a backdrop tap, and Back. */
  onCancel: () => void;
  /** Small label above the title. Defaults to "Confirm". */
  kicker?: ReactNode;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * A short confirmation popup card (0.28.0, #419) for heavier or multi-item destructive actions, built on
 * `ModalSheet` with the pinned circle `X`. Cancel (left) and the confirm button (right) sit in a pinned
 * `.hp-form-actions` footer. Routine single-item deletes usually suit an Undo toast instead; see the README.
 */
export function ConfirmSheet({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  danger = true,
  onConfirm,
  onCancel,
  kicker = 'Confirm',
  restoreFocusRef,
}: ConfirmSheetProps) {
  return (
    <ModalSheet
      open={open}
      onClose={onCancel}
      kicker={kicker}
      title={title}
      dismissStyle="x"
      closeLabel={cancelLabel}
      restoreFocusRef={restoreFocusRef}
      className="hp-confirm-sheet"
    >
      <div className="hp-confirm-message">{message}</div>
      <div className="hp-form-actions">
        <button type="button" className="secondary-btn" onClick={onCancel}>
          {cancelLabel}
        </button>
        <button type="button" className={danger ? 'danger-btn' : 'primary-btn'} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </ModalSheet>
  );
}
