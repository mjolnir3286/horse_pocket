import { MAX_IMPORT_BYTES } from '../core/backup/safety.ts';

/** Saves text as a file download. */
export function downloadTextFile(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type ReadFileResult = { ok: true; text: string } | { ok: false; message: string };

/** Reads a chosen backup file as text. Files over the 5 MB cap are refused before reading. */
export async function readBackupFile(file: File): Promise<ReadFileResult> {
  if (file.size > MAX_IMPORT_BYTES) {
    return { ok: false, message: 'That file is too large to be a backup (over 5 MB).' };
  }
  try {
    return { ok: true, text: await file.text() };
  } catch {
    return { ok: false, message: 'That file couldn’t be read.' };
  }
}
