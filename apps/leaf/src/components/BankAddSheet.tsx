import { FileUp } from 'lucide-react';
import { ModalSheet } from '@hp/shared';

interface Props {
  open: boolean;
  onClose: () => void;
  onNewBank: () => void;
  onImport: () => void;
}

/** Chooser behind the Banks tab + button: create an empty bank or import one. */
export default function BankAddSheet({ open, onClose, onNewBank, onImport }: Props) {
  return (
    <ModalSheet open={open} onClose={onClose} kicker="Banks" title="Add bank" dismissStyle="x">
      <div className="chooser-list">
        <button type="button" className="chooser-option" onClick={onNewBank}>
          <strong>New bank</strong>
          <span className="small muted">Start an empty bank and add questions</span>
        </button>
        <button type="button" className="chooser-option" onClick={onImport}>
          <strong className="chooser-option-title">
            <FileUp size={16} aria-hidden="true" /> Import
          </strong>
          <span className="small muted">Paste JSON or pick a file, or use Copy AI instructions</span>
        </button>
      </div>
    </ModalSheet>
  );
}
