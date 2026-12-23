import type { ComponentType } from 'react';
import { formatTabBadge } from '../tabBadge.ts';

export interface HeaderIconButtonProps {
  /** A Lucide icon (or any icon taking `size` and `aria-hidden`). */
  icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  /** Accessible name and tooltip. Include the count when there is a badge, such as "Bookmarks, 3". */
  label: string;
  onClick: () => void;
  /** Optional count badge. Hidden when missing or 0; above 99 shows "99+". */
  badge?: number | null;
  /** True when the button opens a sheet or dialog (sets `aria-haspopup`). Defaults to true. */
  opensDialog?: boolean;
  /** Replaces the button's class. Defaults to `header-icon-btn`. */
  className?: string;
  /** Replaces the badge's class. Defaults to `header-icon-badge`. */
  badgeClassName?: string;
}

/**
 * A top-right header icon button (0.26.0, #386), in the same slot, size, and badge style as the Alerts
 * bell. `HeaderAlertsButton` is built on it. Put it in the header's `.header-actions`.
 */
export function HeaderIconButton({
  icon: Icon,
  label,
  onClick,
  badge,
  opensDialog = true,
  className = 'header-icon-btn',
  badgeClassName = 'header-icon-badge',
}: HeaderIconButtonProps) {
  const badgeText = badge == null ? null : formatTabBadge(badge);
  return (
    <button type="button" className={className} aria-label={label} title={label} aria-haspopup={opensDialog ? 'dialog' : undefined} onClick={onClick}>
      <Icon size={20} aria-hidden="true" />
      {badgeText && (
        <span className={badgeClassName} aria-hidden="true">
          {badgeText}
        </span>
      )}
    </button>
  );
}
