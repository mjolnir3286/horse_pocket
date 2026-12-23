import { Bell, BellOff } from 'lucide-react';
import { formatTabBadge } from '../tabBadge.ts';
import { HeaderIconButton } from './HeaderIconButton.tsx';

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
 * Built on `HeaderIconButton` (0.26.0), with the same markup as before.
 */
export function HeaderAlertsButton({ unreadCount, alertsOff, onOpen }: HeaderAlertsButtonProps) {
  const badge = alertsOff ? null : formatTabBadge(unreadCount);
  const label = alertsOff ? 'Alerts: Off' : badge ? `Alerts, ${badge} unread` : 'Alerts';
  return (
    <HeaderIconButton
      icon={alertsOff ? BellOff : Bell}
      label={label}
      onClick={onOpen}
      badge={alertsOff ? null : unreadCount}
      className={`header-alerts-btn${alertsOff ? ' alerts-off' : ''}`}
      badgeClassName="header-alerts-badge"
    />
  );
}
