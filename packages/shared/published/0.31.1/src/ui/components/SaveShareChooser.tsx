import type { Ref } from 'react';
import { FileDown, Share2 } from 'lucide-react';

export interface SaveShareChooserProps {
  /** Accessible name of the group, such as "Export backup". */
  label: string;
  /** Shows the "Unencrypted" note. */
  unencrypted?: boolean;
  sharing: boolean;
  saveRef?: Ref<HTMLButtonElement>;
  onSave: () => void;
  onShare: () => void;
  onCancel: () => void;
}

/** The Save file / Share / Cancel choice after Export, on browsers that can share files. */
export function SaveShareChooser({ label, unencrypted, sharing, saveRef, onSave, onShare, onCancel }: SaveShareChooserProps) {
  return (
    <div className="drawer-confirm-box" role="group" aria-label={label}>
      {unencrypted && <p className="drawer-data-note text-danger">Unencrypted</p>}
      <div className="drawer-data-actions">
        <button ref={saveRef} type="button" className="secondary-btn drawer-data-btn" disabled={sharing} onClick={onSave}>
          <FileDown size={15} aria-hidden="true" />
          Save file
        </button>
        <button type="button" className="secondary-btn drawer-data-btn" disabled={sharing} onClick={onShare}>
          <Share2 size={15} aria-hidden="true" />
          Share
        </button>
      </div>
      <button type="button" className="secondary-btn drawer-data-btn" disabled={sharing} onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}
