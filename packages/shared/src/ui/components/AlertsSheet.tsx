import type { ReactNode, RefObject } from 'react';
import { BellPlus, Check, CheckCheck, MailOpen, RefreshCw } from 'lucide-react';
import { FullScreenView } from './FullScreenView.tsx';
import { TrashDeleteButton } from './TrashDeleteButton.tsx';
import { SortSelect } from './SortSelect.tsx';
import { alertsRangeOptions, type AlertsDirection, type AlertsRange } from '../../core/alertsRange.ts';

/** One alert row in the shared Alerts sheet. Apps map their own alerts to this. */
export interface AlertsSheetItem {
  id: string;
  title: ReactNode;
  detail?: ReactNode;
  read: boolean;
}

export interface AlertsSheetProps {
  open: boolean;
  onClose: () => void;
  /** The app's name, shown as the sheet kicker. */
  appName: string;
  items: readonly AlertsSheetItem[];
  range: AlertsRange;
  /** `forward` for upcoming events (Stall), `backward` for new episodes or books (Couch, Loft). */
  direction: AlertsDirection;
  onRangeChange: (range: AlertsRange) => void;
  /** Manual check. */
  onRefresh: () => void;
  checking: boolean;
  /** `Notification.permission`, or `'unsupported'`. The notify button shows only while `'default'`. */
  permission: string;
  onEnableNotifications: () => void;
  onMarkAllRead: () => void;
  onMarkAllUnread: () => void;
  onClearRead: () => void;
  /** Tapping a row: mark it read and open/jump to the item. */
  onOpenItem: (id: string) => void;
  onToggleRead: (id: string) => void;
  onDelete: (id: string) => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * The shared Alerts sheet (#330): range dropdown, compact icon toolbar, and alert rows with a
 * read/unread toggle and the trailing red trash icon. Since #404 it is a full-screen view: the top bar
 * (back arrow and title) and the toolbar stay pinned; only the alerts list scrolls (`alerts-body`, in `chrome.css`).
 */
export function AlertsSheet({
  open,
  onClose,
  appName,
  items,
  range,
  direction,
  onRangeChange,
  onRefresh,
  checking,
  permission,
  onEnableNotifications,
  onMarkAllRead,
  onMarkAllUnread,
  onClearRead,
  onOpenItem,
  onToggleRead,
  onDelete,
  restoreFocusRef,
}: AlertsSheetProps) {
  const off = range === 'off';
  const hasUnread = items.some((item) => !item.read);
  const hasRead = items.some((item) => item.read);
  return (
    <FullScreenView open={open} onClose={onClose} kicker={appName} title="Alerts" backLabel="Close alerts" className="alerts-sheet" restoreFocusRef={restoreFocusRef}>
      <div className="alerts-toolbar">
        <SortSelect options={alertsRangeOptions(direction)} value={range} onChange={onRangeChange} label="Range" compact={false} />
        <div className="alerts-tools">
          <button
            type="button"
            className={`ghost-btn icon-btn${checking ? ' alerts-checking' : ''}`}
            aria-label={checking ? 'Checking…' : 'Refresh'}
            title={checking ? 'Checking…' : 'Refresh'}
            disabled={checking || off}
            onClick={onRefresh}
          >
            <RefreshCw size={18} aria-hidden="true" />
          </button>
          <button type="button" className="ghost-btn icon-btn" aria-label="Mark all read" title="Mark all read" disabled={!hasUnread} onClick={onMarkAllRead}>
            <CheckCheck size={18} aria-hidden="true" />
          </button>
          <button type="button" className="ghost-btn icon-btn" aria-label="Mark all unread" title="Mark all unread" disabled={!hasRead} onClick={onMarkAllUnread}>
            <MailOpen size={18} aria-hidden="true" />
          </button>
          <TrashDeleteButton label="Clear read" disabled={!hasRead} onClick={onClearRead} />
          {permission === 'default' && (
            <button
              type="button"
              className="ghost-btn icon-btn"
              aria-label="Enable phone notifications"
              title="Enable phone notifications"
              onClick={onEnableNotifications}
            >
              <BellPlus size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      <div className="alerts-body">
        {off ? (
          <p className="alerts-empty muted">Alerts are off.</p>
        ) : items.length === 0 ? (
          <p className="alerts-empty muted">No alerts.</p>
        ) : (
          <ul className="alerts-list">
            {items.map((item) => (
              <li key={item.id} className={`alerts-row${item.read ? ' read' : ' unread'}`}>
                <button
                  type="button"
                  className="ghost-btn icon-btn alerts-read-toggle"
                  aria-label={item.read ? 'Mark unread' : 'Mark read'}
                  aria-pressed={item.read}
                  title={item.read ? 'Mark unread' : 'Mark read'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleRead(item.id);
                  }}
                >
                  <Check size={16} aria-hidden="true" />
                </button>
                <button type="button" className="alerts-row-main" onClick={() => onOpenItem(item.id)}>
                  <span className="alerts-row-title">{item.title}</span>
                  {item.detail ? <span className="alerts-row-detail muted small">{item.detail}</span> : null}
                  {!item.read && <span className="visually-hidden"> (unread)</span>}
                </button>
                <TrashDeleteButton
                  label="Delete alert"
                  className="row-delete"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(item.id);
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </FullScreenView>
  );
}
