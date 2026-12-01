import { hasUnsafeKeys, isPlainRecord } from './safety.ts';

/**
 * The Horse Pocket backup file (#52).
 *
 * One JSON file with a section per app, so a file from one app and a file that
 * later carries several apps use the same shape. An app writes and reads only
 * its own section; it never touches another app's data.
 *
 *   {
 *     "format": "horse-pocket-backup",
 *     "version": 1,
 *     "exportedAt": "2026-11-30T12:00:00.000Z",
 *     "apps": { "shed": { "version": 1, "data": { ... } } }
 *   }
 *
 * `version` is the file format version. Each section's `version` is that app's
 * own data version, which the app checks and migrates. Older per-app files
 * (`{ "app": "shed", "version": 1, "exportedAt": ..., ...fields }`) still read.
 */
export const BACKUP_FORMAT = 'horse-pocket-backup';
export const BACKUP_FORMAT_VERSION = 1;

export interface BackupAppSection {
  /** The app's own data version. */
  version: number;
  /** The app's data. Untrusted when read: the app must rebuild it from known fields. */
  data: unknown;
}

export interface HorsePocketBackup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_FORMAT_VERSION;
  exportedAt: string;
  apps: Record<string, BackupAppSection>;
}

export function buildBackup(appId: string, dataVersion: number, data: unknown, now: Date = new Date()): HorsePocketBackup {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_FORMAT_VERSION,
    exportedAt: now.toISOString(),
    apps: { [appId]: { version: dataVersion, data } },
  };
}

/** `horse-pocket-backup-<appId>-YYYY-MM-DD.json`, using the device's local date. */
export function backupFilename(appId: string, now: Date = new Date(), encrypted = false): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return `horse-pocket-backup-${appId}-${date}${encrypted ? '.encrypted' : ''}.json`;
}

export type ReadBackupFailure = 'invalid-json' | 'not-a-backup' | 'wrong-app' | 'unsupported-version' | 'unsafe' | 'encrypted';

export type ReadBackupResult =
  | {
      ok: true;
      /** `horse-pocket` for the shared format, `legacy` for an older single-app file. */
      source: 'horse-pocket' | 'legacy';
      exportedAt: string;
      /** The app's own data version for this file. */
      dataVersion: number;
      /** Untrusted. Rebuild from known fields before use. */
      data: unknown;
      /** Other apps whose sections are in the file. They are ignored. */
      otherApps: string[];
    }
  | { ok: false; reason: ReadBackupFailure; message: string };

function fail(reason: ReadBackupFailure, message: string): ReadBackupResult {
  return { ok: false, reason, message };
}

function isDataVersion(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

/**
 * Parses backup text for one app. Does not decrypt: an encrypted file fails with reason
 * `encrypted`, so the caller can ask for the password, decrypt, and call this again.
 */
export function readBackup(text: string, appId: string, appName: string = appId): ReadBackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return fail('invalid-json', `That file isn’t valid JSON. Choose a ${appName} backup (.json).`);
  }
  if (!isPlainRecord(parsed)) return fail('not-a-backup', `That file isn’t a ${appName} backup.`);
  if (hasUnsafeKeys(parsed)) return fail('unsafe', 'That file contains data that isn’t allowed, so it was not imported.');

  const exportedAt = typeof parsed.exportedAt === 'string' ? parsed.exportedAt.slice(0, 40) : '';

  if (parsed.format === 'horse-pocket-backup-encrypted') {
    return fail('encrypted', 'This backup is password-protected.');
  }

  if (parsed.format === BACKUP_FORMAT) {
    if (parsed.version !== BACKUP_FORMAT_VERSION) {
      return fail('unsupported-version', `This backup uses file format ${String(parsed.version)}, which this ${appName} can’t read.`);
    }
    const apps = parsed.apps;
    if (!isPlainRecord(apps)) return fail('not-a-backup', `That file isn’t a ${appName} backup.`);
    const names = Object.keys(apps);
    const section = Object.hasOwn(apps, appId) ? apps[appId] : undefined;
    if (!isPlainRecord(section)) {
      return fail('wrong-app', `That backup has no ${appName} data${names.length ? ` (it is from ${names.join(', ')})` : ''}.`);
    }
    if (!isDataVersion(section.version)) {
      return fail('unsupported-version', `This backup’s ${appName} data has a version this ${appName} can’t read.`);
    }
    return {
      ok: true,
      source: 'horse-pocket',
      exportedAt,
      dataVersion: section.version,
      data: section.data,
      otherApps: names.filter((n) => n !== appId),
    };
  }

  if (typeof parsed.app === 'string') {
    if (parsed.app !== appId) return fail('wrong-app', `That backup is from a different app, not ${appName}.`);
    if (!isDataVersion(parsed.version)) {
      return fail('unsupported-version', `This backup is version ${String(parsed.version)}, which this ${appName} can’t read.`);
    }
    const rest: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (key !== 'app' && key !== 'version' && key !== 'exportedAt') rest[key] = value;
    }
    return { ok: true, source: 'legacy', exportedAt, dataVersion: parsed.version, data: rest, otherApps: [] };
  }

  return fail('not-a-backup', `That file isn’t a ${appName} backup.`);
}
