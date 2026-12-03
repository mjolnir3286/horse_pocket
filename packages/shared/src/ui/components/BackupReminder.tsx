import { useId } from 'react';
import { BACKUP_SNOOZE_DAYS } from '../../core/backupReminder.ts';
import { useBackupReminder } from '../hooks/useBackupReminder.ts';

export interface BackupReminderProps {
  /** The app's key prefix, e.g. `shed_`. */
  prefix: string;
  /** The app's own check that there is data worth backing up. The banner never shows without it. */
  hasData: boolean;
  /** Optional "Back up now" button: start the app's export. The app calls `recordBackup(prefix)` once it succeeds. */
  onBackup?: () => void;
}

/**
 * A quiet, dismissible banner shown about 30 days after the last backup (see `core/backupReminder`).
 * Place it near the top of the page content. Renders nothing when it is not due.
 */
export function BackupReminder({ prefix, hasData, onBackup }: BackupReminderProps) {
  const { due, daysSince, snooze, turnOff } = useBackupReminder(prefix, hasData);
  const textId = useId();
  if (!due) return null;
  return (
    <section className="backup-banner" aria-labelledby={textId}>
      <p id={textId} className="backup-banner-text">
        {daysSince === null ? "You haven't backed up yet." : `Your last backup was ${daysSince} days ago.`} Everything is saved only on this device,
        so a backup protects it if the browser data is cleared or the device is lost.
      </p>
      <div className="backup-banner-actions">
        {onBackup && (
          <button type="button" className="primary-btn" onClick={onBackup}>
            Back up now
          </button>
        )}
        <button type="button" className="secondary-btn" onClick={snooze} aria-label={`Snooze the backup reminder for ${BACKUP_SNOOZE_DAYS} days`}>
          Snooze
        </button>
        <button type="button" className="ghost-btn" onClick={turnOff} aria-label="Turn off the backup reminder">
          Turn off
        </button>
      </div>
    </section>
  );
}
