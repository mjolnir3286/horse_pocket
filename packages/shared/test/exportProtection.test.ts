import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  NO_EXPORT_PROTECTION,
  PASSWORD_EMPTY_MESSAGE,
  PASSWORD_MISMATCH_MESSAGE,
  PASSWORD_RECOVERY_WARNING,
  checkExportProtection,
  decryptBackup,
  encryptBackup,
  isEncryptedBackup,
  setProtect,
} from '../src/core/index.ts';
import { SHARED_VERSION } from '../src/version.ts';

test('password protection is off by default and Download makes a normal file', () => {
  assert.equal(NO_EXPORT_PROTECTION.protect, false);
  assert.deepEqual(checkExportProtection(NO_EXPORT_PROTECTION), { ok: true, password: null });
});

test('ticking the box keeps what was typed, unticking clears both fields', () => {
  const ticked = setProtect(NO_EXPORT_PROTECTION, true);
  assert.equal(ticked.protect, true);
  const typed = { ...ticked, password: 'pw', confirm: 'pw' };
  assert.deepEqual(setProtect(typed, true), typed);
  const unticked = setProtect(typed, false);
  assert.deepEqual(unticked, { protect: false, password: '', confirm: '' });
  assert.deepEqual(checkExportProtection(unticked), { ok: true, password: null });
});

test('a stale password is ignored when the box is not ticked', () => {
  assert.deepEqual(checkExportProtection({ protect: false, password: 'left over', confirm: 'other' }), { ok: true, password: null });
});

test('export is blocked when the box is ticked and the password is empty', () => {
  const empty = checkExportProtection({ protect: true, password: '', confirm: '' });
  assert.deepEqual(empty, { ok: false, message: PASSWORD_EMPTY_MESSAGE, field: 'password', invalid: ['password'] });
  const onlyConfirm = checkExportProtection({ protect: true, password: '', confirm: 'x' });
  assert.equal(onlyConfirm.ok, false);
});

test('export is blocked when the two passwords differ, with no trimming or normalizing', () => {
  for (const confirm of ['', 'secre', 'Secret', 'secret ']) {
    const r = checkExportProtection({ protect: true, password: 'secret', confirm });
    assert.deepEqual(r, { ok: false, message: PASSWORD_MISMATCH_MESSAGE, field: 'confirm', invalid: ['password', 'confirm'] });
  }
});

test('matching passwords are used exactly as typed', () => {
  assert.deepEqual(checkExportProtection({ protect: true, password: ' pässword 1 ', confirm: ' pässword 1 ' }), {
    ok: true,
    password: ' pässword 1 ',
  });
});

test('the wording says a forgotten password cannot be recovered', () => {
  assert.match(PASSWORD_RECOVERY_WARNING, /no way to recover a forgotten password/);
});

test('SHARED_VERSION matches the version in package.json', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
  assert.equal(SHARED_VERSION, pkg.version);
});

// A file made by 0.10.0's encryptBackup('{"hello":"horse"}', 'correct horse'). The format must not change.
const FILE_FROM_0_10_0 = `{
  "format": "horse-pocket-backup-encrypted",
  "version": 1,
  "kdf": "PBKDF2-SHA256",
  "iterations": 600000,
  "cipher": "AES-256-GCM",
  "salt": "JZkn0tBVU7QdCQ1ZvigsxA==",
  "iv": "B51q5FXy7Z5gmYrB",
  "ciphertext": "CEeCq3ub2bRrbgRp8dVUxSHnY6B2TKHUMcsEHCrIrn/A"
}`;

test('the encrypted file format is unchanged: a 0.10.0 file still opens', async () => {
  assert.ok(isEncryptedBackup(FILE_FROM_0_10_0));
  assert.deepEqual(await decryptBackup(FILE_FROM_0_10_0, 'correct horse'), { ok: true, text: '{"hello":"horse"}' });
  const wrong = await decryptBackup(FILE_FROM_0_10_0, 'wrong');
  assert.equal(wrong.ok, false);
});

test('the encrypted file format is unchanged: same fields and settings, round trip', async () => {
  const text = await encryptBackup('{"a":1}', 'pw');
  const file = JSON.parse(text) as Record<string, unknown>;
  assert.deepEqual(Object.keys(file), ['format', 'version', 'kdf', 'iterations', 'cipher', 'salt', 'iv', 'ciphertext']);
  assert.equal(file.format, 'horse-pocket-backup-encrypted');
  assert.equal(file.version, 1);
  assert.equal(file.kdf, 'PBKDF2-SHA256');
  assert.equal(file.iterations, 600_000);
  assert.equal(file.cipher, 'AES-256-GCM');
  assert.deepEqual(await decryptBackup(text, 'pw'), { ok: true, text: '{"a":1}' });
});
