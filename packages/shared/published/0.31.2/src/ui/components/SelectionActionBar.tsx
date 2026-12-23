import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ListMinus, ListPlus, X } from 'lucide-react';

export interface SelectionActionBarProps {
  /** How many items are selected. The bar is hidden at 0. */
  count: number;
  onExit: () => void;
  onPrimary: () => void;
  /** Accessible name and tooltip of the add button. Defaults to "Add to list". */
  primaryLabel?: string;
  /** Pass only while a specific list is showing, or whenever removing should be offered. */
  onRemove?: () => void;
  /** Accessible name and tooltip of the remove button. Defaults to "Remove from list". */
  removeLabel?: string;
  /** Extra icon buttons before the remove button, such as a watched toggle (0.31.0). Use the same icon-only button style. */
  extraActions?: ReactNode;
}

/** The pinned bar above the tab bar while multi-selecting (0.30.0, #444). Hides the floating add button. */
export function SelectionActionBar({
  count,
  onExit,
  onPrimary,
  primaryLabel = 'Add to list',
  onRemove,
  removeLabel = 'Remove from list',
  extraActions,
}: SelectionActionBarProps) {
  if (count <= 0) return null;
  const bar = (
    <div className="hp-selection-bar" role="toolbar" aria-label="Selection">
      <span className="hp-selection-count" role="status">
        {count} selected
      </span>
      <div className="hp-selection-actions">
        {extraActions}
        {onRemove && (
          <button type="button" className="secondary-btn icon-btn" aria-label={removeLabel} title={removeLabel} onClick={onRemove}>
            <ListMinus size={18} aria-hidden="true" />
          </button>
        )}
        <button type="button" className="primary-btn icon-btn" aria-label={primaryLabel} title={primaryLabel} onClick={onPrimary}>
          <ListPlus size={18} aria-hidden="true" />
        </button>
        <button type="button" className="sheet-close-x" aria-label="Cancel selection" title="Cancel selection" onClick={onExit}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
  return typeof document !== 'undefined' ? createPortal(bar, document.body) : bar;
}
