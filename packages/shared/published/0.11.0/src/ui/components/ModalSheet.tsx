import { useId, useRef, type ReactNode, type RefObject } from 'react';
import { X } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap.ts';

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
  closeLabel: string;
  /** Short lead-in paragraph, also used as the dialog description. */
  intro?: ReactNode;
  className?: string;
  restoreFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
  /** Text of the bottom button. */
  closeButtonText?: string;
}

/** The standard bottom-sheet dialog used by Help and About. */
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
  closeButtonText = 'Close',
}: ModalSheetProps) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useFocusTrap(open, dialogRef, onClose, closeRef, restoreFocusRef);

  if (!open) return null;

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
          <button ref={closeRef} type="button" className="secondary-btn icon-btn" aria-label={closeLabel} onClick={onClose}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        {intro ? (
          <p id={descId} className="sheet-intro">
            {intro}
          </p>
        ) : null}
        {children}
        <div className="sheet-actions">
          <button type="button" className="primary-btn" onClick={onClose}>
            {closeButtonText}
          </button>
        </div>
      </div>
    </div>
  );
}
