import type { StallEvent } from './events.ts';
import { shareFileText, shareFilename } from './shareImport.ts';

/** The Stall file for one event or several: its name, its text and the title the share sheet shows. */
export interface EventFile {
  filename: string;
  text: string;
  title: string;
}

export function eventFile(events: readonly StallEvent[], appName: string, now: Date = new Date()): EventFile {
  return {
    filename: shareFilename(events, now),
    text: shareFileText(events),
    title: events.length === 1 ? events[0].title : appName + ' events',
  };
}

/**
 * The browser pieces: the app passes the shared `canShareFile`, `shareFile` and `downloadTextFile` from `@hp/shared`.
 * They are passed in rather than imported so `node --test` can run this file without loading the shared UI.
 */
export interface ShareDeps {
  canShare: (file: File) => boolean;
  share: (file: File, title?: string) => Promise<'shared' | 'cancelled' | 'failed'>;
  download: (filename: string, text: string) => void;
}

/** Saves the file straight to the device. */
export function saveEventFile(file: EventFile, deps: ShareDeps): void {
  deps.download(file.filename, file.text);
}

/**
 * Opens the browser's share sheet with the file. Browsers that can't share files download it instead,
 * and so does a share the browser refuses. Closing the share sheet is a quiet cancel.
 * Resolves true when the file was shared or saved, false when the share was cancelled.
 */
export async function shareEventFile(file: EventFile, deps: ShareDeps): Promise<boolean> {
  const shared = new File([file.text], file.filename, { type: 'application/json' });
  if (!deps.canShare(shared)) {
    deps.download(file.filename, file.text);
    return true;
  }
  const result = await deps.share(shared, file.title);
  if (result === 'cancelled') return false;
  if (result === 'failed') deps.download(file.filename, file.text);
  return true;
}
