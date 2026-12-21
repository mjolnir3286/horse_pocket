import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap.ts';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock.ts';
import { useBackToClose } from '../hooks/useBackToClose.ts';

export type ConfirmTone = 'danger' | 'accent';

export interface ConfirmSheetProps {
  open: boolean;
  /** The short prompt, such as `Delete "Biology"?`. */
  title: string;
  /** Optional short detail under the title. Wraps to a couple of lines when needed. */
  body?: ReactNode;
  /** Accessible name of the circle check button. Defaults to "Delete". */
  confirmLabel?: string;
  /** Accessible name of the circle X button. Defaults to "Cancel". */
  cancelLabel?: string;
  /** `danger` (default) tints the check button as a danger button; `accent` tints it with the app accent. */
  tone?: ConfirmTone;
  onConfirm: () => void;
  /** Also called by the circle X, Escape, a backdrop tap, and Back. */
  onCancel: () => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * A toast-style confirmation bar (0.28.0, #419) for heavier or multi-item destructive actions, and for the
 * side menu's Reset. It looks like the Undo toast: the same compact bottom bar above the phone tab bar and
 * the floating add button, with the prompt on the left and two circular icon buttons on the right, a
 * neutral circle `X` (cancel) and a circle check (confirm). A subtle dim backdrop blocks the page, so a
 * backdrop tap, Escape, and Back cancel. Routine single-item deletes usually suit an Undo toast instead.
 */
export function ConfirmSheet({
  open,
  title,
  body,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  onCancel,
  restoreFocusRef,
}: ConfirmSheetProps) {
  const titleId = useId();
  const bodyId = useId();
  const barRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  // Focus starts on the safe choice (cancel). Escape cancels.
  useFocusTrap(open, barRef, onCancel, cancelRef, restoreFocusRef);
  useBodyScrollLock(open);
  useBackToClose(open, onCancel);

  // The side menu's own focus trap also listens for Escape and Tab on the document. When this bar opens
  // over the menu, run first (capture phase) and stop the event, so Escape cancels only this bar and Tab
  // stays inside it.
  const onCancelRef = useRef(onCancel);
  useEffect(() => {
    onCancelRef.current = onCancel;
  });
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        onCancelRef.current();
        return;
      }
      const bar = barRef.current;
      if (event.key !== 'Tab' || !bar) return;
      event.stopImmediatePropagation();
      const buttons = Array.from(bar.querySelectorAll<HTMLButtonElement>('button:not([disabled])'));
      if (buttons.length === 0) return;
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.shiftKey
        ? index <= 0
          ? buttons.length - 1
          : index - 1
        : index === -1 || index === buttons.length - 1
          ? 0
          : index + 1;
      event.preventDefault();
      buttons[next].focus();
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [open]);

  if (!open) return null;

  const bar = (
    <div
      className="hp-confirm-backdrop"
      onClick={(e) => {
        // Clicks bubble through React parents (SideMenu's backdrop closes the menu), so stop them here.
        e.stopPropagation();
        onCancel();
      }}
      role="presentation"
    >
      <div
        ref={barRef}
        className="hp-confirm-bar"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={body ? bodyId : undefined}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="hp-confirm-text">
          <p id={titleId} className="hp-confirm-title">
            {title}
          </p>
          {body ? (
            <div id={bodyId} className="hp-confirm-body">
              {body}
            </div>
          ) : null}
        </div>
        <div className="hp-confirm-actions">
          <button
            ref={cancelRef}
            type="button"
            className="hp-confirm-btn hp-confirm-cancel"
            aria-label={cancelLabel}
            title={cancelLabel}
            onClick={onCancel}
          >
            <X size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`hp-confirm-btn hp-confirm-ok ${tone === 'accent' ? 'tone-accent' : 'tone-danger'}`}
            aria-label={confirmLabel}
            title={confirmLabel}
            onClick={onConfirm}
          >
            <Check size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  // Render at the end of <body> so the bar sits above the side menu and other overlays.
  return typeof document !== 'undefined' ? createPortal(bar, document.body) : bar;
}
