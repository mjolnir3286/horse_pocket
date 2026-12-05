import { useId, useRef, type ReactNode } from 'react';
import { LEGAL_PAGES, LEGAL_PAGE_LABELS, legalPageUrl } from '../../core/legal.ts';
import { useFocusTrap } from '../hooks/useFocusTrap.ts';

export interface LegalNoticeProps {
  appName: string;
  portalUrl: string;
  /** What this app does with health or personal information, in plain words. */
  details: ReactNode;
  onAccept: () => void;
}

/**
 * The first-visit notice. It cannot be dismissed with Escape or a click outside:
 * the person must agree to continue. Each app shows it on its own and stores its own
 * acknowledgment (see `hasAcknowledgedLegalNotice`).
 */
export function LegalNotice({ appName, portalUrl, details, onAccept }: LegalNoticeProps) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const acceptRef = useRef<HTMLButtonElement>(null);
  useFocusTrap(true, dialogRef, null, acceptRef);

  return (
    <div className="modal-backdrop legal-backdrop" role="presentation">
      <div
        ref={dialogRef}
        className="modal-sheet legal-sheet"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        tabIndex={-1}
      >
        <h2 id={titleId} className="sheet-title">
          Before you use {appName}
        </h2>
        <div id={descId} className="legal-body">
          <p>
            {appName} is a personal tool. It is not medical, legal, or financial advice. Everything you enter stays on this device. Nothing is
            sent to us, and there are no accounts or ads.
          </p>
          <p>{details}</p>
          <p>Clearing your browser data erases it, so export a backup now and then.</p>
          <p className="legal-links">
            Please read the{' '}
            {LEGAL_PAGES.map((page, i) => (
              <span key={page}>
                {i > 0 && (i === LEGAL_PAGES.length - 1 ? ', and ' : ', ')}
                <a href={legalPageUrl(page, portalUrl)} target="_blank" rel="noopener noreferrer">
                  {LEGAL_PAGE_LABELS[page]}
                </a>
              </span>
            ))}
            .
          </p>
        </div>
        <div className="sheet-actions">
          <button ref={acceptRef} type="button" className="primary-btn" onClick={onAccept}>
            I understand and agree
          </button>
        </div>
      </div>
    </div>
  );
}
