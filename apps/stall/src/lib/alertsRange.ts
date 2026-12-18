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
