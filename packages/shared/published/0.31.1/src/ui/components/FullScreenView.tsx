import { useId, useRef, type ReactNode, type RefObject } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap.ts';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock.ts';
import { useBackToClose } from '../hooks/useBackToClose.ts';

export interface FullScreenViewProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Small label above the title, such as "Help". */
  kicker?: ReactNode;
  /** Accessible name of the top-left back arrow. Defaults to "Back". */
  backLabel?: string;
  /** Optional controls at the right end of the pinned top bar. */
  headerActions?: ReactNode;
  /** Optional pinned bottom bar, for example Cancel / Save or icon buttons and Done. */
  footer?: ReactNode;
  className?: string;
  restoreFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
  /** Disables the back arrow, for example while saving. */
  backDisabled?: boolean;
}

/**
 * A full-screen dialog (#404): a pinned top bar with an icon-only `←` back arrow (like Sift's reader),
 * the title, and optional actions; a scrolling body; and an optional pinned bottom bar. While open, the
 * page behind can't scroll, and Escape or Back closes the view.
 */
export function FullScreenView({
  open,
  onClose,
  title,
  kicker,
  backLabel = 'Back',
  headerActions,
  footer,
  className,
  restoreFocusRef,
  children,
  backDisabled = false,
}: FullScreenViewProps) {
  const titleId = useId();
  const viewRef = useRef<HTMLDivElement>(null);
  useFocusTrap(open, viewRef, onClose, viewRef, restoreFocusRef);
  useBodyScrollLock(open);
  useBackToClose(open, onClose);

  if (!open) return null;

  return (
    <div
      ref={viewRef}
      className={`hp-fs-view${className ? ` ${className}` : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
    >
      <div className="hp-fs-header">
        <button
          type="button"
          className="ghost-btn icon-btn hp-fs-back"
          aria-label={backLabel}
          title={backLabel}
          disabled={backDisabled}
          onClick={onClose}
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <div className="hp-fs-heading">
          {kicker ? <p className="sheet-kicker">{kicker}</p> : null}
          <h2 id={titleId} className="hp-fs-title">
            {title}
          </h2>
        </div>
        {headerActions ? <div className="hp-fs-header-actions">{headerActions}</div> : null}
      </div>
      <div className="hp-fs-body">{children}</div>
      {footer ? <div className="hp-fs-footer">{footer}</div> : null}
    </div>
  );
}
