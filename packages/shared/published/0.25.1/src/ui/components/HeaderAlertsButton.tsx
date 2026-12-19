import { Bell, BellOff } from 'lucide-react';
import { formatTabBadge } from '../tabBadge.ts';

export interface HeaderAlertsButtonProps {
  /** Unread alerts. The badge shows only when alerts are on and this is above 0. */
  unreadCount: number;
  /** True when the alerts range is `Off`: a grayed-out, crossed-out bell with no badge. */
  alertsOff: boolean;
  onOpen: () => void;
}

/**
 * The header bell for apps with alerts (#330). Tapping it opens the shared Alerts sheet.
 * Only apps with alerts put it in the header; the header has no Install button.
 */
export function HeaderAlertsButton({ unreadCount, alertsOff, onOpen }: HeaderAlertsButtonProps) {
  const badge = alertsOff ? null : formatTabBadge(unreadCount);
  const label = alertsOff ? 'Alerts: Off' : badge ? `Alerts, ${badge} unread` : 'Alerts';
  const Icon = alertsOff ? BellOff : Bell;
  return (
    <button
      type="button"
      className={`header-alerts-btn${alertsOff ? ' alerts-off' : ''}`}
      aria-label={label}
      title={label}
      aria-haspopup="dialog"
      onClick={onOpen}
    >
      <Icon size={20} aria-hidden="true" />
      {badge && (
        <span className="header-alerts-badge" aria-hidden="true">
          {badge}
        </span>
      )}
    </button>
  );
}
