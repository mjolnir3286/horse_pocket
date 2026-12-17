import type { MouseEventHandler } from 'react';
import { Trash2 } from 'lucide-react';

export interface TrashDeleteButtonProps {
  /** Accessible name, such as "Remove planned Apple" or "Delete expense 2". Required: the button shows only an icon. */
  label: string;
  onClick: MouseEventHandler<HTMLButtonElement>;
  /** Tooltip. Defaults to `label`. */
  title?: string;
  disabled?: boolean;
  /** Extra classes from the app, for layout only. */
  className?: string;
}

/**
 * The red trash-can icon button for anything that deletes or clears (#264). Same size and ghost style
 * as Shed's row delete (`ghost-btn icon-btn`, 16px `Trash2`), in the danger color.
 * On a list row, put it at the row's trailing edge and add `row-delete` so it stays there.
 */
export function TrashDeleteButton({ label, onClick, title, disabled, className }: TrashDeleteButtonProps) {
  return (
    <button
      type="button"
      className={`ghost-btn icon-btn trash-delete-btn${className ? ` ${className}` : ''}`}
      aria-label={label}
      title={title ?? label}
      disabled={disabled}
      onClick={onClick}
    >
      <Trash2 size={16} aria-hidden="true" />
    </button>
  );
}
