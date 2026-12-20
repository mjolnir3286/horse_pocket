import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NO_EXPORT_PROTECTION, PASSWORD_EMPTY_MESSAGE, PASSWORD_MISMATCH_MESSAGE } from '../src/core/backup/exportProtection.ts';
import {
  SHARE_BACKUP_FAILED,
  afterShare,
  canShareFile,
  exportStep,
  shareFile,
  showSharePasswordNote,
} from '../src/web/shareFile.ts';

const file = () => new File(['{}'], 'shed-backup.json', { type: 'application/json' });

function setNavigator(value: unknown) {
  Object.defineProperty(globalThis, 'navigator', { value, configurable: true, writable: true });
}

test('file sharing is not available without navigator.share or navigator.canShare', () => {
  setNavigator(undefined);
  assert.equal(canShareFile(file()), false);
  setNavigator({});
  assert.equal(canShareFile(file()), false);
  setNavigator({ share: async () => {} });
  assert.equal(canShareFile(file()), false);
  setNavigator({ canShare: () => true });
  assert.equal(canShareFile(file()), false);
});

test('file sharing follows navigator.canShare({ files }) and treats a throwing check as unavailable', () => {
  let seen: unknown;
  setNavigator({
    share: async () => {},
    canShare: (data: unknown) => {
      seen = data;
      return false;
    },
  });
  const f = file();
  assert.equal(canShareFile(f), false);
  setNavigator({ share: async () => {}, canShare: () => true });
  assert.equal(canShareFile(file()), true);
  assert.deepEqual(seen, { files: [f] });
  setNavigator({
    share: async () => {},
    canShare: () => {
      throw new TypeError('nope');
    },
  });
  assert.equal(canShareFile(file()), false);
});

test('Export downloads directly when file sharing is unavailable', () => {
  assert.deepEqual(exportStep(NO_EXPORT_PROTECTION, false), { step: 'download', password: null });
  assert.deepEqual(exportStep({ protect: true, password: 'pw', confirm: 'pw' }, false), { step: 'download', password: 'pw' });
});

test('Export opens the Save file / Share chooser when the browser can share files', () => {
  assert.deepEqual(exportStep(NO_EXPORT_PROTECTION, true), { step: 'choose', password: null });
  assert.deepEqual(exportStep({ protect: true, password: 'pw', confirm: 'pw' }, true), { step: 'choose', password: 'pw' });
});

test('password validation still blocks Export before the chooser can open', () => {
  assert.deepEqual(exportStep({ protect: true, password: '', confirm: '' }, true), {
    step: 'blocked',
    message: PASSWORD_EMPTY_MESSAGE,
    field: 'password',
    invalid: ['password'],
  });
  assert.deepEqual(exportStep({ protect: true, password: 'a', confirm: 'b' }, true), {
    step: 'blocked',
    message: PASSWORD_MISMATCH_MESSAGE,
    field: 'confirm',
    invalid: ['password', 'confirm'],
  });
});

test('the Unencrypted label in the chooser shows only for a backup without a password', () => {
  assert.equal(showSharePasswordNote(false), true);
  assert.equal(showSharePasswordNote(true), false);
});

test('shareFile passes the file and title, and reports shared, cancelled, or failed', async () => {
  const calls: unknown[] = [];
  setNavigator({
    share: async (data: unknown) => {
      calls.push(data);
    },
  });
  const f = file();
  assert.equal(await shareFile(f, 'Shed backup'), 'shared');
  assert.deepEqual(calls, [{ files: [f], title: 'Shed backup' }]);

  setNavigator({
    share: async () => {
      throw Object.assign(new Error('cancel'), { name: 'AbortError' });
    },
  });
  assert.equal(await shareFile(f), 'cancelled');

  setNavigator({
    share: async () => {
      throw Object.assign(new Error('denied'), { name: 'NotAllowedError' });
    },
  });
  assert.equal(await shareFile(f), 'failed');

  setNavigator({});
  assert.equal(await shareFile(f), 'failed');
});

test('after Share the chooser closes on success, stays quietly on cancel, and shows a short error on failure', () => {
  assert.deepEqual(afterShare('shared'), { close: true, error: null });
  assert.deepEqual(afterShare('cancelled'), { close: false, error: null });
  assert.deepEqual(afterShare('failed'), { close: false, error: "Couldn't share the file." });
  assert.equal(SHARE_BACKUP_FAILED, "Couldn't share the file.");
});
