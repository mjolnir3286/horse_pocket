import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { moveNoticeState, moveNoticeText } from '../../core/moveNotice.ts';
import { useSaveFailed } from '../hooks/useSaveFailed.ts';
import { downloadPlainBackup } from '../../web/download.ts';

export interface MoveNoticeProps {
  appId: string;
  /** The same function the app gives the side menu. */
  exportData: () => { version: number; data: unknown };
}

/** Temporary "we are moving, back up your data" message (#162). Closes for this visit only. */
export function MoveNotice({ appId, exportData }: MoveNoticeProps) {
  const [state] = useState(() => moveNoticeState(Date.now(), window.location.hostname));
  const [closed, setClosed] = useState(false);
  const saveFailed = useSaveFailed();
  // The failed-save message sits in the same place and also offers a backup.
  if (state === 'hidden' || closed || saveFailed) return null;
  return (
    <div className="move-notice" role="region" aria-label="Moving notice">
      <p className="move-notice-text">{moveNoticeText(state)}</p>
      <div className="move-notice-actions">
        <button
          type="button"
          className="secondary-btn move-notice-btn"
          onClick={() => {
            const { version, data } = exportData();
            downloadPlainBackup(appId, version, data);
          }}
        >
          <Download size={15} aria-hidden="true" />
          Download backup
        </button>
        <button type="button" className="secondary-btn move-notice-btn" onClick={() => setClosed(true)} aria-label="Close this message">
          <X size={15} aria-hidden="true" />
          Close
        </button>
      </div>
    </div>
  );
}
