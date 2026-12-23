import { createPortal } from 'react-dom';
import { ListPlus, X } from 'lucide-react';

export interface SelectionActionBarProps {
  /** How many items are selected. The bar is hidden at 0. */
  count: number;
  onExit: () => void;
  onPrimary: () => void;
  /** Defaults to "Add to list". */
  primaryLabel?: string;
  /** Pass only while a specific list is showing. */
  onRemove?: () => void;
  /** Defaults to "Remove from list". */
  removeLabel?: string;
}

/** The pinned bar above the tab bar while multi-selecting (0.30.0, #444). Hides the floating add button. */
export function SelectionActionBar({
  count,
  onExit,
  onPrimary,
  primaryLabel = 'Add to list',
  onRemove,
  removeLabel = 'Remove from list',
}: SelectionActionBarProps) {
  if (count <= 0) return null;
  const bar = (
    <div className="hp-selection-bar" role="toolbar" aria-label="Selection">
      <span className="hp-selection-count" role="status">
        {count} selected
      </span>
      <div className="hp-selection-actions">
        {onRemove && (
          <button type="button" className="secondary-btn hp-selection-btn" onClick={onRemove}>
            {removeLabel}
          </button>
        )}
        <button type="button" className="primary-btn hp-selection-btn" onClick={onPrimary}>
          <ListPlus size={15} aria-hidden="true" />
          {primaryLabel}
        </button>
        <button type="button" className="sheet-close-x" aria-label="Cancel selection" title="Cancel selection" onClick={onExit}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
  return typeof document !== 'undefined' ? createPortal(bar, document.body) : bar;
}
