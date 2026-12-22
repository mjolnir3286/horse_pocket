import { Contact, UserPlus } from 'lucide-react';
import { ModalSheet } from '@hp/shared';

interface Props {
  onAddPerson: () => void;
  onImport: () => void;
  onClose: () => void;
}

/** The + button's mini add card, like Shed's: a short popup with a pinned circle X to choose Add person or Import contacts. */
export function AddSheet({ onAddPerson, onImport, onClose }: Props) {
  return (
    <ModalSheet open onClose={onClose} kicker="Stable" title="Add" dismissStyle="x" className="add-sheet">
      <div className="add-choices" role="group" aria-label="What to add">
        <button type="button" className="card add-choice" onClick={onAddPerson}>
          <UserPlus size={22} aria-hidden="true" />
          <span>Add person</span>
        </button>
        <button type="button" className="card add-choice" onClick={onImport}>
          <Contact size={22} aria-hidden="true" />
          <span>Import contacts</span>
        </button>
      </div>
    </ModalSheet>
  );
}
