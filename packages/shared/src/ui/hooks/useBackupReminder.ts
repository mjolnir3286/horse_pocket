import { useCallback, useEffect, useState } from 'react';
import {
  BACKUP_REMINDER_EVENT,
  daysSinceBackup,
  isBackupDue,
  noteBackupDataSeen,
  readBackupReminder,
  snoozeBackupReminder,
  turnOffBackupReminder,
} from '../../core/backupReminder.ts';

/**
 * Whether the backup reminder is due, and what to do about it. `prefix` is the app's key prefix
 * (`shed_`); `hasData` is the app's own check that there is something worth backing up. Re-checks
 * on mount, when the tab becomes visible, and whenever a backup is recorded or the reminder changes.
 */
export function useBackupReminder(prefix: string, hasData: boolean) {
  const [, bump] = useState(0);
  const refresh = useCallback(() => bump((n) => n + 1), []);

  useEffect(() => {
    noteBackupDataSeen(prefix, hasData);
  }, [prefix, hasData]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener(BACKUP_REMINDER_EVENT, refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener(BACKUP_REMINDER_EVENT, refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  const now = Date.now();
  const state = readBackupReminder(prefix);
  return {
    due: isBackupDue(state, hasData, now),
    daysSince: daysSinceBackup(state, now),
    snooze: () => snoozeBackupReminder(prefix),
    turnOff: () => turnOffBackupReminder(prefix),
  };
}
