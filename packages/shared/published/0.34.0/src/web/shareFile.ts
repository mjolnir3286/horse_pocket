/**
 * Handing a backup file to the phone's or computer's own share sheet (#54).
 * Nothing is sent by Horse Pocket: the browser's share sheet passes the file to whatever the person picks.
 */

import { checkExportProtection, type ExportProtection, type PasswordField } from '../core/backup/exportProtection.ts';
import { downloadTextFile } from './download.ts';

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

/**
 * Chromium (Chrome, Edge, Samsung Internet, and so on, except on iOS) only shares files whose
 * extension and MIME type are on its allowlist, and `.json` / `application/json` isn't on it. `canShare`
 * doesn't check that list, so it says yes and `share` then rejects with NotAllowedError ("Permission denied").
 */
export function isChromiumShare(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent ?? '';
  // Every browser on iPhone and iPad uses WebKit, which has no such list.
  if (/iPhone|iPad|iPod/.test(ua)) return false;
  return /Chrome\/|Chromium\/|Edg(A|iOS)?\/|SamsungBrowser\//.test(ua);
}

/**
 * The file to hand to the share sheet. A `.json` file becomes a `text/plain` copy named `<name>.json.txt`
 * on Chromium, which refuses `.json` but allows `.txt`. The copy holds the same text.
 */
export function shareableFile(file: File, chromium: boolean = isChromiumShare()): File {
  const json = /\.json$/i.test(file.name) || file.type === 'application/json';
  if (!chromium || !json) return file;
  const name = /\.json$/i.test(file.name) ? `${file.name}.txt` : `${file.name.replace(/\.[^.]*$/, '')}.txt`;
  return new File([file], name, { type: 'text/plain' });
}

/** Opens the share sheet with the file. A closed or cancelled share sheet is 'cancelled', not a failure. */
export async function shareFile(file: File, title?: string): Promise<ShareFileResult> {
  const nav = shareNavigator();
  if (!nav || typeof nav.share !== 'function') return 'failed';
  const shared = shareableFile(file);
  try {
    await nav.share(title ? { files: [shared], title } : { files: [shared] });
    return 'shared';
  } catch (error) {
    return (error as { name?: unknown } | null)?.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

export const SHARE_BACKUP_FAILED = "Couldn't share the file.";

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

/** The chooser marks a backup "Unencrypted" only when it isn't password-protected. */
export function showSharePasswordNote(encrypted: boolean): boolean {
  return !encrypted;
}

/** What the chooser does after Share: close on success, stay with no message on cancel, stay with a short error on failure. */
export function afterShare(result: ShareFileResult): { close: boolean; error: string | null } {
  if (result === 'shared') return { close: true, error: null };
  if (result === 'cancelled') return { close: false, error: null };
  return { close: false, error: SHARE_BACKUP_FAILED };
}

/** A text file (such as a shared list, meal, or bank) with the title the share sheet shows. */
export interface ShareTextFile {
  filename: string;
  text: string;
  /** Shown by the share sheet, such as the list's name. */
  title?: string;
}

/**
 * The browser pieces behind direct sharing. Left out, the real `canShareFile`, `shareFile` and
 * `downloadTextFile` are used; tests pass fakes.
 */
export interface ShareTextFileDeps {
  canShare: (file: File) => boolean;
  share: (file: File, title?: string) => Promise<ShareFileResult>;
  download: (filename: string, text: string) => void;
}

function shareTextFileDeps(deps?: ShareTextFileDeps): ShareTextFileDeps {
  return deps ?? { canShare: canShareFile, share: shareFile, download: downloadTextFile };
}

/** Saves the file straight to the device (0.33.3). */
export function saveTextFile(file: ShareTextFile, deps?: ShareTextFileDeps): void {
  shareTextFileDeps(deps).download(file.filename, file.text);
}

/**
 * Opens the browser's share sheet with the file, with no Save file / Share panel in between (0.33.3).
 * Browsers that can't share files download it instead, and so does a share the browser refuses.
 * Closing the share sheet is a quiet cancel.
 * Resolves true when the file was shared or saved, false when the share was cancelled.
 */
export async function shareOrDownloadTextFile(file: ShareTextFile, deps?: ShareTextFileDeps): Promise<boolean> {
  const d = shareTextFileDeps(deps);
  const shared = new File([file.text], file.filename, { type: 'application/json' });
  if (!d.canShare(shared)) {
    d.download(file.filename, file.text);
    return true;
  }
  const result = await d.share(shared, file.title);
  if (result === 'cancelled') return false;
  if (result === 'failed') d.download(file.filename, file.text);
  return true;
}
