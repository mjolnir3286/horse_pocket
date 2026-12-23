import { useId, useRef, type ReactNode, type RefObject } from 'react';
import { X } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap.ts';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock.ts';
import { useBackToClose } from '../hooks/useBackToClose.ts';

/** What the sheet's bottom back-out button is for. */
export type SheetDismiss = 'close' | 'cancel';

/** Where the sheet's back-out control sits: the bottom button (default) or a pinned top-right circle X. */
export type SheetDismissStyle = 'x' | 'bottom';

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
   * Accessible name of the pinned circle X when `dismissStyle="x"` (defaults to "Close"). With the
   * default bottom button this label is not rendered; the button's visible text is its name.
   */
  closeLabel?: string;
  /** Short lead-in paragraph, also used as the dialog description. */
  intro?: ReactNode;
  className?: string;
  restoreFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
  /**
   * Bottom back-out button: `'close'` for sheets that don't save anything (Help, About, details),
   * `'cancel'` for forms that save. Defaults to `'close'`.
   */
  dismiss?: SheetDismiss;
  /** Text of the bottom button. Overrides `dismiss` ("Close" or "Cancel"), for example "Got it". */
  closeButtonText?: string;
  /**
   * Set `false` when the sheet's own content already has its Cancel (or Close) button, so the sheet
   * shows only one back-out control. Escape, a backdrop tap, and Back still close the sheet.
   */
  showDismissButton?: boolean;
  /** Set `true` to disable the bottom button, for example Turn's Done with fewer than 2 entries. */
  dismissDisabled?: boolean;
  /**
   * `'x'` shows a pinned top-right circle X in the header and leaves out the bottom button, for
   * read-only and detail popup cards (#404). Defaults to `'bottom'`, the pinned bottom button.
   */
  dismissStyle?: SheetDismissStyle;
  /**
   * Optional controls shown in the pinned header just before the circle X, such as a detail card's
   * quick action and ellipsis menu (0.31.1). Only rendered with dismissStyle="x". Omit it and the
   * header markup stays the same, so other apps are unchanged.
   */
  headerActions?: ReactNode;
}

/**
 * The standard bottom-sheet dialog (popup card). The header stays pinned at the top, the intro and
 * content scroll in `.sheet-body`, and the bottom button or the content's `.hp-form-actions` stays
 * pinned at the bottom. While open, the page behind can't scroll and Back closes the sheet (#404).
 */
export function ModalSheet({
  open,
  onClose,
  kicker,
  title,
  titleAside,
  closeLabel,
  intro,
  className,
  restoreFocusRef,
  children,
  dismiss = 'close',
  closeButtonText,
  showDismissButton = true,
  dismissDisabled = false,
  dismissStyle = 'bottom',
  headerActions,
}: ModalSheetProps) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  // The sheet itself takes focus on open, so opening never scrolls down to the bottom button.
  useFocusTrap(open, dialogRef, onClose, dialogRef, restoreFocusRef);
  useBodyScrollLock(open);
  useBackToClose(open, onClose);

  if (!open) return null;

  const buttonText = closeButtonText ?? (dismiss === 'cancel' ? 'Cancel' : 'Close');
  const circleX = dismissStyle === 'x';
  const showBottomButton = showDismissButton && !circleX;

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
          {circleX && headerActions ? (
            <div className="sheet-header-actions">
              {headerActions}
              <button type="button" className="sheet-close-x" aria-label={closeLabel || 'Close'} title={closeLabel || 'Close'} onClick={onClose}>
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          ) : circleX ? (
            <button type="button" className="sheet-close-x" aria-label={closeLabel || 'Close'} title={closeLabel || 'Close'} onClick={onClose}>
              <X size={18} aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <div className="sheet-body">
          {intro ? (
            <p id={descId} className="sheet-intro">
              {intro}
            </p>
          ) : null}
          {children}
        </div>
        {showBottomButton ? (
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
