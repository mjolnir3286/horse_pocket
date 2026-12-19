import { useId, useRef, type ReactNode, type RefObject } from 'react';
import { useFocusTrap } from '../hooks/useFocusTrap.ts';

/** What the sheet's bottom back-out button is for. */
export type SheetDismiss = 'close' | 'cancel';

export interface ModalSheetProps {
  open: boolean;
  onClose: () => void;
  /** Small label above the title, such as "Help". */
  kicker: ReactNode;
  title: string;
  /**
   * Optional control rendered immediately after the title. Omit it and the header markup
   * stays the same, so other apps are unchanged.
   */
  titleAside?: ReactNode;
  /**
   * @deprecated Since 0.16.0 the sheet has no close X, so this label is not rendered. It is still
   * accepted so apps on the old API keep compiling. The bottom button's visible text is its name.
   */
  closeLabel?: string;
  /** Short lead-in paragraph, also used as the dialog description. */
  intro?: ReactNode;
  className?: string;
  restoreFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
  /**
   * Bottom back-out button: `'close'` for sheets that don't save anything (Help, About, details),
   * `'cancel'` for forms that save. Defaults to `'close'`. Sheets have no close X (0.16.0, #264).
   */
  dismiss?: SheetDismiss;
  /** Text of the bottom button. Overrides `dismiss` ("Close" or "Cancel"), for example Help's "Got it". */
  closeButtonText?: string;
  /**
   * Set `false` when the sheet's own content already has its Cancel (or Close) button, so the sheet
   * shows only one back-out control. Escape and a backdrop tap still close the sheet.
   */
  showDismissButton?: boolean;
  /** Set `true` to disable the bottom button, for example Turn's Done with fewer than 2 entries. */
  dismissDisabled?: boolean;
}

/**
 * The standard bottom-sheet dialog used by Help and About. No close X: one bottom Close (read-only)
 * or Cancel (forms) button backs out, next to any buttons the content adds.
 */
export function ModalSheet({
  open,
  onClose,
  kicker,
  title,
  titleAside,
  intro,
  className,
  restoreFocusRef,
  children,
  dismiss = 'close',
  closeButtonText,
  showDismissButton = true,
  dismissDisabled = false,
}: ModalSheetProps) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  // The sheet itself takes focus on open, so opening never scrolls down to the bottom button.
  useFocusTrap(open, dialogRef, onClose, dialogRef, restoreFocusRef);

  if (!open) return null;

  const buttonText = closeButtonText ?? (dismiss === 'cancel' ? 'Cancel' : 'Close');

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        ref={dialogRef}
        className={`modal-sheet${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={intro ? descId : undefined}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-header">
          <div>
            <p className="sheet-kicker">{kicker}</p>
            {titleAside ? (
              <div className="sheet-title-row">
                <h2 id={titleId} className="sheet-title">
                  {title}
                </h2>
                {titleAside}
              </div>
            ) : (
              <h2 id={titleId} className="sheet-title">
                {title}
              </h2>
            )}
          </div>
        </div>
        {intro ? (
          <p id={descId} className="sheet-intro">
            {intro}
          </p>
        ) : null}
        {children}
        {showDismissButton ? (
          <div className="sheet-actions">
            <button
              type="button"
              className="primary-btn"
              disabled={dismissDisabled}
              onClick={onClose}
            >
              {buttonText}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
