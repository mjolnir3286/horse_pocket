import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NO_EXPORT_PROTECTION, PASSWORD_EMPTY_MESSAGE, PASSWORD_MISMATCH_MESSAGE } from '../src/core/backup/exportProtection.ts';
import {
  SHARE_BACKUP_FAILED,
  afterShare,
  canShareFile,
  exportStep,
  shareFile,
  isChromiumShare,
  shareableFile,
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

test('Chromium is detected except on iOS, where every browser uses WebKit', () => {
  setNavigator({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Mobile Safari/537.36 EdgA/157.0.0.0' });
  assert.equal(isChromiumShare(), true);
  setNavigator({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36' });
  assert.equal(isChromiumShare(), true);
  setNavigator({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/157.0.0.0 Mobile/15E148 Safari/604.1' });
  assert.equal(isChromiumShare(), false);
  setNavigator({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  assert.equal(isChromiumShare(), false);
});

test('a .json file is shared as a text/plain .json.txt copy on Chromium, and unchanged elsewhere', async () => {
  const json = new File(['{"a":1}'], 'hp-couch-list-share-test-2026-12-23.json', { type: 'application/json' });
  const copy = shareableFile(json, true);
  assert.equal(copy.name, 'hp-couch-list-share-test-2026-12-23.json.txt');
  assert.equal(copy.type, 'text/plain');
  assert.equal(await copy.text(), '{"a":1}');
  assert.equal(shareableFile(json, false), json);
  const png = new File(['x'], 'pic.png', { type: 'image/png' });
  assert.equal(shareableFile(png, true), png);
});

test('shareFile hands Chromium the .txt copy of a .json file', async () => {
  let sent: File | undefined;
  setNavigator({
    userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Mobile Safari/537.36',
    share: async (data: { files: File[] }) => {
      sent = data.files[0];
    },
    canShare: () => true,
  });
  assert.equal(await shareFile(new File(['{}'], 'list.json', { type: 'application/json' })), 'shared');
  assert.equal(sent?.name, 'list.json.txt');
  assert.equal(sent?.type, 'text/plain');
});
