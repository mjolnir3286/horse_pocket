/**
 * Handing a backup file to the phone's or computer's own share sheet (#54).
 * Nothing is sent by Horse Pocket: the browser's share sheet passes the file to whatever the person picks.
 */

import { checkExportProtection, type ExportProtection, type PasswordField } from '../core/backup/exportProtection.ts';

type ShareNavigator = {
  share?: (data: ShareData) => Promise<void>;
  canShare?: (data: ShareData) => boolean;
};

function shareNavigator(): ShareNavigator | undefined {
  return typeof navigator === 'undefined' ? undefined : (navigator as ShareNavigator);
}

/** True when this browser can share files, so Export can offer Share. Wrapped so a throwing canShare counts as no. */
export function canShareFile(file: File): boolean {
  const nav = shareNavigator();
  if (!nav || typeof nav.share !== 'function' || typeof nav.canShare !== 'function') return false;
  try {
    return nav.canShare({ files: [file] }) === true;
  } catch {
    return false;
  }
}

export type ShareFileResult = 'shared' | 'cancelled' | 'failed';

/** Opens the share sheet with the file. A closed or cancelled share sheet is 'cancelled', not a failure. */
export async function shareFile(file: File, title?: string): Promise<ShareFileResult> {
  const nav = shareNavigator();
  if (!nav || typeof nav.share !== 'function') return 'failed';
  try {
    await nav.share(title ? { files: [file], title } : { files: [file] });
    return 'shared';
  } catch (error) {
    return (error as { name?: unknown } | null)?.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

export const SHARE_BACKUP_FAILED = "Couldn't share the file.";
export const SHARE_UNPROTECTED_NOTE = 'Set a password before sharing, since where you share it may not be private.';

export type ExportStep =
  | { step: 'blocked'; message: string; field: PasswordField; invalid: PasswordField[] }
  | { step: 'download'; password: string | null }
  | { step: 'choose'; password: string | null };

/**
 * What Export does once the backup file exists: a password problem stops it first, then browsers that can
 * share files get the Save file / Share chooser, and the rest download straight away.
 */
export function exportStep(protection: ExportProtection, canShare: boolean): ExportStep {
  const check = checkExportProtection(protection);
  if (!check.ok) return { step: 'blocked', message: check.message, field: check.field, invalid: check.invalid };
  return { step: canShare ? 'choose' : 'download', password: check.password };
}

/** The chooser reminds about a password only when the backup isn't password-protected. */
export function showSharePasswordNote(encrypted: boolean): boolean {
  return !encrypted;
}

/** What the chooser does after Share: close on success, stay with no message on cancel, stay with a short error on failure. */
export function afterShare(result: ShareFileResult): { close: boolean; error: string | null } {
  if (result === 'shared') return { close: true, error: null };
  if (result === 'cancelled') return { close: false, error: null };
  return { close: false, error: SHARE_BACKUP_FAILED };
}
