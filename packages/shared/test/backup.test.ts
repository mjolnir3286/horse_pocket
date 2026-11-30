import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BACKUP_FORMAT,
  MAX_IMPORT_BYTES,
  backupFilename,
  buildBackup,
  decryptBackup,
  encryptBackup,
  hasUnsafeKeys,
  isEncryptedBackup,
  readBackup,
} from '../src/core/index.ts';

test('round trip through the shared format', () => {
  const text = JSON.stringify(buildBackup('shed', 2, { foods: [1, 2] }, new Date('2026-11-30T12:00:00Z')));
  const r = readBackup(text, 'shed');
  assert.ok(r.ok);
  assert.equal(r.source, 'horse-pocket');
  assert.equal(r.dataVersion, 2);
  assert.deepEqual(r.data, { foods: [1, 2] });
});

test('reads only its own section and lists the others', () => {
  const text = JSON.stringify({
    format: BACKUP_FORMAT,
    version: 1,
    exportedAt: 'x',
    apps: { shed: { version: 1, data: { a: 1 } }, couch: { version: 1, data: { b: 2 } } },
  });
  const r = readBackup(text, 'shed');
  assert.ok(r.ok);
  assert.deepEqual(r.data, { a: 1 });
  assert.deepEqual(r.otherApps, ['couch']);
});

test('wrong app, bad JSON, and future format are refused', () => {
  const other = JSON.stringify(buildBackup('couch', 1, {}));
  const wrong = readBackup(other, 'shed');
  assert.ok(!wrong.ok && wrong.reason === 'wrong-app');
  const bad = readBackup('{nope', 'shed');
  assert.ok(!bad.ok && bad.reason === 'invalid-json');
  const future = readBackup(JSON.stringify({ format: BACKUP_FORMAT, version: 9, apps: {} }), 'shed');
  assert.ok(!future.ok && future.reason === 'unsupported-version');
  const junk = readBackup('[1,2]', 'shed');
  assert.ok(!junk.ok && junk.reason === 'not-a-backup');
});

test('legacy single-app files still read', () => {
  const r = readBackup(JSON.stringify({ app: 'shed', version: 1, exportedAt: 'x', foods: [] }), 'shed');
  assert.ok(r.ok);
  assert.equal(r.source, 'legacy');
  assert.deepEqual(r.data, { foods: [] });
  const wrong = readBackup(JSON.stringify({ app: 'couch', version: 1 }), 'shed');
  assert.ok(!wrong.ok && wrong.reason === 'wrong-app');
});

test('unsafe keys are rejected at any depth', () => {
  const evil = '{"format":"horse-pocket-backup","version":1,"apps":{"shed":{"version":1,"data":{"a":{"__proto__":{"x":1}}}}}}';
  const r = readBackup(evil, 'shed');
  assert.ok(!r.ok && r.reason === 'unsafe');
  assert.equal(hasUnsafeKeys({ a: [{ constructor: 1 }] }), true);
  assert.equal(hasUnsafeKeys({ a: [{ ok: 1 }] }), false);
  let deep: unknown = {};
  for (let i = 0; i < 50_000; i++) deep = { n: deep };
  assert.equal(hasUnsafeKeys(deep), false);
  assert.equal(MAX_IMPORT_BYTES, 5 * 1024 * 1024);
});

test('encrypted backups report as encrypted, then decrypt', async () => {
  const plain = JSON.stringify(buildBackup('shed', 1, { secret: 'x' }));
  const enc = await encryptBackup(plain, 'pw');
  assert.ok(isEncryptedBackup(enc));
  assert.ok(!enc.includes('secret'));
  const locked = readBackup(enc, 'shed');
  assert.ok(!locked.ok && locked.reason === 'encrypted');
  const ok = await decryptBackup(enc, 'pw');
  assert.ok(ok.ok);
  assert.equal(ok.text, plain);
  const bad = await decryptBackup(enc, 'wrong');
  assert.ok(!bad.ok && bad.reason === 'bad-password');
});

test('tampered or weakened encrypted files fail', async () => {
  const enc = JSON.parse(await encryptBackup('{}', 'pw'));
  const weak = await decryptBackup(JSON.stringify({ ...enc, iterations: 1 }), 'pw');
  assert.ok(!weak.ok && weak.reason === 'invalid');
  const changed = await decryptBackup(JSON.stringify({ ...enc, iterations: 600_001 }), 'pw');
  assert.ok(!changed.ok);
  const garbage = await decryptBackup('nope', 'pw');
  assert.ok(!garbage.ok && garbage.reason === 'invalid');
});

test('backup file names use the local date', () => {
  assert.equal(backupFilename('shed', new Date(2026, 10, 3)), 'horse-pocket-backup-shed-2026-11-03.json');
  assert.equal(backupFilename('shed', new Date(2026, 10, 3), true), 'horse-pocket-backup-shed-2026-11-03.encrypted.json');
});
