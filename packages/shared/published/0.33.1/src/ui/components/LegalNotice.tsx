import { useId, useRef, type ReactNode } from 'react';
import { LEGAL_PAGE_LABELS, legalPageUrl } from '../../core/legal.ts';
import { useFocusTrap } from '../hooks/useFocusTrap.ts';

export interface LegalNoticeProps {
  appName: string;
  portalUrl: string;
  /** Optional app-specific line(s) shown under the shared notice, such as a disclaimer or lookup note. */
  details?: ReactNode;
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
            This app is in active development. By using this app, you agree to the Horse Pocket{' '}
            <a href={legalPageUrl('terms', portalUrl)} target="_blank" rel="noopener noreferrer">
              {LEGAL_PAGE_LABELS.terms}
            </a>{' '}
            and{' '}
            <a href={legalPageUrl('privacy', portalUrl)} target="_blank" rel="noopener noreferrer">
              {LEGAL_PAGE_LABELS.privacy}
            </a>
            .
          </p>
          {Array.isArray(details)
            ? details.map((line, i) => <p key={i}>{line}</p>)
            : details
              ? <p>{details}</p>
              : null}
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
