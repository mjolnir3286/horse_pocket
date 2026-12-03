/**
 * Backup reminder: when to nudge a person to export a JSON backup.
 *
 * Everything lives on the device, so the reminder is a plain in-app banner (no push, no network).
 * The last-backup time and the snooze / off choice are saved under ONE app-prefixed key. That key is
 * device state, not user data: leave it out of backups (a restore from an old file would show an old
 * date) and clear it on Reset app data (`createResetPlan` already owns every `<appId>_` key; use
 * `clearBackupReminder` if an app has its own plan).
 *
 * Timing rules (all pure; `now` is a millisecond timestamp):
 * - Never shown when the app has no data, or when the person turned it off.
 * - Due once BACKUP_REMINDER_DAYS (30) have passed since the last backup. If there has never been
 *   one, the clock starts the first time the app reports data (`firstSeen`), not at install,
 *   so a person who has only just started logging is not nagged.
 * - Snooze hides it for BACKUP_SNOOZE_DAYS (7), then it is due again.
 * - A date in the future (clock changed) is never due.
 */
import { readStorage, writeStorage } from './storage.ts';

export const BACKUP_REMINDER_DAYS = 30;
export const BACKUP_SNOOZE_DAYS = 7;
export const BACKUP_REMINDER_EVENT = 'hp-backup-reminder-change';
const DAY_MS = 86_400_000;

export interface BackupReminderState {
  /** When the last successful export finished. */
  lastBackup?: number;
  /** When the app first reported data and had never been backed up. */
  firstSeen?: number;
  snoozedUntil?: number;
  /** The person chose "Turn off". */
  off?: boolean;
}

/** Key names for an app prefix such as `shed_`. Exclude these from backups; Reset clears them. */
export function backupReminderKeys(prefix: string): { reminder: string; persistAsked: string } {
  return { reminder: `${prefix}backup_reminder_v1`, persistAsked: `${prefix}persist_asked_v1` };
}

/** True for the keys above: use it to skip them when building a backup. */
export function isBackupReminderKey(prefix: string, key: string): boolean {
  const k = backupReminderKeys(prefix);
  return key === k.reminder || key === k.persistAsked;
}

function time(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined;
}

export function parseBackupReminderState(raw: unknown): BackupReminderState | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  return { lastBackup: time(r.lastBackup), firstSeen: time(r.firstSeen), snoozedUntil: time(r.snoozedUntil), off: r.off === true };
}

/** True when the banner should show. */
export function isBackupDue(state: BackupReminderState, hasData: boolean, now: number): boolean {
  if (!hasData || state.off) return false;
  if (state.snoozedUntil !== undefined && now < state.snoozedUntil) return false;
  const since = state.lastBackup ?? state.firstSeen;
  if (since === undefined) return false;
  return now - since >= BACKUP_REMINDER_DAYS * DAY_MS;
}

/** Whole days since the last backup, or null if there has never been one. */
export function daysSinceBackup(state: BackupReminderState, now: number): number | null {
  if (state.lastBackup === undefined) return null;
  return Math.max(0, Math.floor((now - state.lastBackup) / DAY_MS));
}

/** Starts the "never backed up" clock the first time the app has data. Returns the same object if nothing changed. */
export function noteDataSeen(state: BackupReminderState, hasData: boolean, now: number): BackupReminderState {
  if (!hasData || state.lastBackup !== undefined || state.firstSeen !== undefined) return state;
  return { ...state, firstSeen: now };
}

// ---- storage wrappers (never throw; a blocked or full store just means no reminder) ----

function notify(): void {
  try {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(BACKUP_REMINDER_EVENT));
  } catch {
    // ignore
  }
}

export function readBackupReminder(prefix: string, storage?: Storage): BackupReminderState {
  return readStorage(backupReminderKeys(prefix).reminder, parseBackupReminderState, {}, storage);
}

function update(prefix: string, change: (s: BackupReminderState) => BackupReminderState, storage?: Storage): void {
  const current = readBackupReminder(prefix, storage);
  const next = change(current);
  if (next === current) return;
  if (writeStorage(backupReminderKeys(prefix).reminder, next, storage)) notify();
}

/** Call after a successful export. Resets the 30-day clock and any snooze; a "Turn off" choice stays. */
export function recordBackup(prefix: string, now: number = Date.now(), storage?: Storage): void {
  update(prefix, (s) => ({ ...s, lastBackup: now, snoozedUntil: undefined }), storage);
}

export function snoozeBackupReminder(prefix: string, now: number = Date.now(), storage?: Storage): void {
  update(prefix, (s) => ({ ...s, snoozedUntil: now + BACKUP_SNOOZE_DAYS * DAY_MS }), storage);
}

export function turnOffBackupReminder(prefix: string, storage?: Storage): void {
  update(prefix, (s) => ({ ...s, off: true }), storage);
}

/** For a settings switch: lets the person turn the reminder back on. */
export function turnOnBackupReminder(prefix: string, storage?: Storage): void {
  update(prefix, (s) => ({ ...s, off: false, snoozedUntil: undefined }), storage);
}

export function noteBackupDataSeen(prefix: string, hasData: boolean, now: number = Date.now(), storage?: Storage): void {
  update(prefix, (s) => noteDataSeen(s, hasData, now), storage);
}

/** Removes the reminder and persist-request keys. For apps with their own Reset plan. */
export function clearBackupReminder(prefix: string, storage?: Storage): void {
  let store = storage;
  try {
    store ??= typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return;
  }
  if (!store) return;
  try {
    const k = backupReminderKeys(prefix);
    store.removeItem(k.reminder);
    store.removeItem(k.persistAsked);
  } catch {
    // ignore
  }
  notify();
}
