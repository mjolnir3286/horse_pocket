import { Download } from 'lucide-react';
import { useSaveFailed } from '../hooks/useSaveFailed.ts';
import { downloadPlainBackup } from '../../web/download.ts';

export interface SaveFailureBannerProps {
  appId: string;
  /** The same function the app gives the side menu. */
  exportData: () => { version: number; data: unknown };
}

/** Shows while the browser refuses to save. Offers a backup, since the newest changes may be only in memory. */
export function SaveFailureBanner({ appId, exportData }: SaveFailureBannerProps) {
  const failed = useSaveFailed();
  if (!failed) return null;
  return (
    <div className="save-failure" role="alert">
      <p className="save-failure-text">Your latest changes could not be saved. Browser storage may be full or blocked. Download a backup so nothing is lost.</p>
      <button
        type="button"
        className="secondary-btn save-failure-btn"
        onClick={() => {
          const { version, data } = exportData();
          downloadPlainBackup(appId, version, data);
        }}
      >
        <Download size={15} aria-hidden="true" />
        Download backup
      </button>
    </div>
  );
}
