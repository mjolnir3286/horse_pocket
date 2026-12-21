import { FileUp } from 'lucide-react';
import { ModalSheet } from '@hp/shared';

export type AddTab = 'income' | 'taxes' | 'expenses';

const CHOOSER: Record<AddTab, { kicker: string; add: string; importHint: string }> = {
  income: {
    kicker: 'Income',
    add: 'Add income',
    importHint: 'Account statement or pay stub',
  },
  taxes: {
    kicker: 'Taxes',
    add: 'Add tax',
    importHint: 'Pay stub',
  },
  expenses: {
    kicker: 'Expenses',
    add: 'Add expense',
    importHint: 'Account statement or pay stub',
  },
};

interface Props {
  tab: AddTab;
  /** False once the tab has the most rows allowed, so Add is disabled like the old inline button. */
  canAdd: boolean;
  onClose: () => void;
  onAdd: () => void;
  onImport: () => void;
}

/** Chooser behind the + button on the Income, Taxes and Expenses tabs: add an entry or import. */
export default function AddChooserSheet({ tab, canAdd, onClose, onAdd, onImport }: Props) {
  const text = CHOOSER[tab];
  return (
    <ModalSheet open onClose={onClose} kicker={text.kicker} title="Add" dismissStyle="x">
      <div className="chooser-list">
        <button type="button" className="chooser-option" disabled={!canAdd} onClick={onAdd}>
          <strong>{text.add}</strong>
        </button>
        <button type="button" className="chooser-option" onClick={onImport}>
          <strong className="chooser-option-title">
            <FileUp size={16} aria-hidden="true" /> Import
          </strong>
          <span className="small muted">{text.importHint}</span>
        </button>
      </div>
    </ModalSheet>
  );
}
