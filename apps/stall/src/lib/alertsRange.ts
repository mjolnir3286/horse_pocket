import { normalizeAlertsRange, type AlertsRange } from '@hp/shared';

/** localStorage key for the alerts range. Starts with `APP_ID` + `_`, so Reset app data clears it. Included in backups. */
export const ALERTS_RANGE_KEY = 'stall_alerts_range_v1';

export function loadAlertsRange(): AlertsRange {
  try {
    const raw = localStorage.getItem(ALERTS_RANGE_KEY);
    return normalizeAlertsRange(raw == null ? null : JSON.parse(raw));
  } catch {
    return normalizeAlertsRange(null);
  }
}

export function saveAlertsRange(range: AlertsRange): void {
  try {
    localStorage.setItem(ALERTS_RANGE_KEY, JSON.stringify(range));
  } catch {
    // ignore: the range just won't be remembered
  }
}

/** localStorage key for deleted alert IDs (#330). Included in backups, so deleted alerts stay gone after a restore. */
export const DELETED_ALERTS_KEY = 'stall_deleted_alerts_v1';

export function loadDeletedAlertIds(): string[] {
  try {
    const raw = localStorage.getItem(DELETED_ALERTS_KEY);
    const parsed: unknown = raw == null ? [] : JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function saveDeletedAlertIds(ids: readonly string[]): void {
  try {
    localStorage.setItem(DELETED_ALERTS_KEY, JSON.stringify(ids));
  } catch {
    // ignore: deleted alerts just won't be remembered
  }
}
