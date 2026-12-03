import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BACKUP_REMINDER_DAYS,
  BACKUP_SNOOZE_DAYS,
  backupReminderKeys,
  clearBackupReminder,
  daysSinceBackup,
  isBackupDue,
  isBackupReminderKey,
  noteBackupDataSeen,
  noteDataSeen,
  parseBackupReminderState,
  readBackupReminder,
  recordBackup,
  snoozeBackupReminder,
  turnOffBackupReminder,
  turnOnBackupReminder,
  createResetPlan,
} from '../src/core/index.ts';
import { requestPersistentStorage } from '../src/web/persist.ts';

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 1);

class MemoryStorage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
}
const mem = () => new MemoryStorage() as unknown as Storage;

test('keys are app-prefixed and recognised', () => {
  const k = backupReminderKeys('shed_');
  assert.equal(k.reminder, 'shed_backup_reminder_v1');
  assert.equal(k.persistAsked, 'shed_persist_asked_v1');
  assert.ok(isBackupReminderKey('shed_', k.reminder) && isBackupReminderKey('shed_', k.persistAsked));
  assert.ok(!isBackupReminderKey('shed_', 'shed_log_v1'));
  assert.ok(!isBackupReminderKey('shed_', backupReminderKeys('couch_').reminder));
});

test('due only after 30 days since the last backup', () => {
  const s = { lastBackup: T0 };
  assert.equal(isBackupDue(s, true, T0 + 29 * DAY), false);
  assert.equal(isBackupDue(s, true, T0 + BACKUP_REMINDER_DAYS * DAY), true);
  assert.equal(daysSinceBackup(s, T0 + 31 * DAY), 31);
});

test('never backed up: the clock starts when data is first seen, not before', () => {
  assert.equal(isBackupDue({}, true, T0 + 90 * DAY), false);
  assert.deepEqual(noteDataSeen({}, false, T0), {});
  const seen = noteDataSeen({}, true, T0);
  assert.equal(seen.firstSeen, T0);
  assert.equal(noteDataSeen(seen, true, T0 + DAY), seen);
  assert.equal(isBackupDue(seen, true, T0 + 29 * DAY), false);
  assert.equal(isBackupDue(seen, true, T0 + 30 * DAY), true);
  assert.equal(daysSinceBackup(seen, T0 + 31 * DAY), null);
  assert.equal(noteDataSeen({ lastBackup: T0 }, true, T0 + DAY).firstSeen, undefined);
});

test('hasData gates everything', () => {
  assert.equal(isBackupDue({ lastBackup: T0 }, false, T0 + 100 * DAY), false);
  assert.equal(isBackupDue({ firstSeen: T0 }, false, T0 + 100 * DAY), false);
});

test('snooze hides for 7 days, off hides for good, a future date is never due', () => {
  const old = { lastBackup: T0, snoozedUntil: T0 + 40 * DAY };
  assert.equal(isBackupDue(old, true, T0 + 39 * DAY), false);
  assert.equal(isBackupDue(old, true, T0 + 40 * DAY), true);
  assert.equal(isBackupDue({ lastBackup: T0, off: true }, true, T0 + 400 * DAY), false);
  assert.equal(isBackupDue({ lastBackup: T0 + 10 * DAY }, true, T0), false);
});

test('storage wrappers: record, snooze, off, on, and bad data', () => {
  const st = mem();
  noteBackupDataSeen('shed_', false, T0, st);
  assert.equal(st.length, 0, 'no data, nothing written');
  noteBackupDataSeen('shed_', true, T0, st);
  assert.equal(readBackupReminder('shed_', st).firstSeen, T0);
  snoozeBackupReminder('shed_', T0 + 31 * DAY, st);
  assert.equal(readBackupReminder('shed_', st).snoozedUntil, T0 + (31 + BACKUP_SNOOZE_DAYS) * DAY);
  recordBackup('shed_', T0 + 32 * DAY, st);
  let s = readBackupReminder('shed_', st);
  assert.equal(s.lastBackup, T0 + 32 * DAY);
  assert.equal(s.snoozedUntil, undefined);
  turnOffBackupReminder('shed_', st);
  recordBackup('shed_', T0 + 33 * DAY, st);
  assert.equal(readBackupReminder('shed_', st).off, true, 'a backup does not turn it back on');
  turnOnBackupReminder('shed_', st);
  s = readBackupReminder('shed_', st);
  assert.equal(s.off, false);
  assert.equal(st.getItem('couch_backup_reminder_v1'), null);
  st.setItem('shed_backup_reminder_v1', '{oops');
  assert.deepEqual(readBackupReminder('shed_', st), {});
  assert.equal(parseBackupReminderState([]), null);
  assert.deepEqual(parseBackupReminderState({ lastBackup: 'x', snoozedUntil: -5, off: 'yes' }), {
    lastBackup: undefined,
    firstSeen: undefined,
    snoozedUntil: undefined,
    off: false,
  });
});

test('clear removes only this app\'s reminder keys, and Reset already owns them', () => {
  const st = mem();
  recordBackup('shed_', T0, st);
  recordBackup('couch_', T0, st);
  st.setItem('shed_persist_asked_v1', '1');
  st.setItem('shed_log_v1', '[]');
  clearBackupReminder('shed_', st);
  assert.equal(st.getItem('shed_backup_reminder_v1'), null);
  assert.equal(st.getItem('shed_persist_asked_v1'), null);
  assert.equal(st.getItem('shed_log_v1'), '[]');
  assert.notEqual(st.getItem('couch_backup_reminder_v1'), null);
  const plan = createResetPlan({ appId: 'shed', basePath: '/horse_pocket/shed/' });
  const k = backupReminderKeys('shed_');
  assert.ok(plan.ownsKey(k.reminder) && plan.ownsKey(k.persistAsked));
});

test('persist: unsupported, already persistent, asks once, and never throws', async () => {
  const st = mem();
  assert.equal(await requestPersistentStorage({ prefix: 'shed_', manager: {}, storage: st }), null);
  assert.equal(await requestPersistentStorage({ prefix: 'shed_', manager: { persisted: async () => true, persist: async () => assert.fail() }, storage: st }), true);
  assert.equal(st.length, 0);
  let calls = 0;
  const manager = { persisted: async () => false, persist: async () => (calls++, true) };
  assert.equal(await requestPersistentStorage({ prefix: 'shed_', manager, storage: st }), true);
  assert.equal(await requestPersistentStorage({ prefix: 'shed_', manager, storage: st }), null);
  assert.equal(calls, 1);
  assert.equal(st.getItem('shed_persist_asked_v1'), '1');
  const boom = { persist: async () => { throw new Error('no'); } };
  assert.equal(await requestPersistentStorage({ prefix: 'loft_', manager: boom, storage: mem() }), null);
  assert.equal(await requestPersistentStorage({ prefix: 'loft_', manager: { persist: async () => false }, storage: mem() }), false);
});
