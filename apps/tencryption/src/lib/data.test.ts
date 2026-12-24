import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildBackup, readBackup } from '../../../../packages/shared/published/0.29.2/src/core/backup/format.ts';
import { createResetPlan } from '../../../../packages/shared/published/0.29.2/src/core/reset.ts';
import { DATA_VERSION, EMPTY_DATA, continueLevel, isLevelOpen, isRevealUnlocked, markBonusDone, markDailyDone, markSolved, sanitizeData, startRun } from './data.ts';

test('sanitizeData keeps known fields only and fixes bad values', () => {
  assert.deepEqual(sanitizeData({}), EMPTY_DATA);
  const d = sanitizeData({
    seed: 'KX7Q2M9D',
    solved: [2, 1, 1, 11, 0, 'x'],
    notebook: [3],
    dailyDone: ['2026-12-19', '2026-12-18', 'nope', '2026-12-19', 5],
    introSeen: true,
    sound: false,
    extra: 1,
  });
  assert.deepEqual(d, { seed: 'KX7Q2M9D', solved: [1, 2], notebook: [1, 2, 3], bonusDone: [], dailyDone: ['2026-12-18', '2026-12-19'], introSeen: true, sound: false, music: true });
  assert.equal(sanitizeData({ seed: 'kx7q2m9d' })?.seed, '');
  assert.equal(sanitizeData({ seed: 'ABCDEFG1' })?.seed, '');
  assert.equal(sanitizeData({ sound: 'no' })?.sound, true);
  assert.equal(sanitizeData(null), null);
  assert.equal(sanitizeData([]), null);
});

test('files open one at a time; a new seed restarts the run but keeps the notebook and dailies', () => {
  let d = { ...EMPTY_DATA, seed: 'KX7Q2M9D' };
  assert.ok(isLevelOpen(d, 1));
  assert.ok(!isLevelOpen(d, 2));
  d = markSolved(d, 1);
  assert.ok(isLevelOpen(d, 2));
  assert.ok(!isLevelOpen(d, 3));
  d = markDailyDone(markDailyDone(d, '2026-12-19'), '2026-12-19');
  assert.deepEqual(d.dailyDone, ['2026-12-19']);
  const next = startRun(d, 'ABCD2345');
  assert.equal(next.seed, 'ABCD2345');
  assert.deepEqual(next.solved, []);
  assert.deepEqual(next.notebook, [1]);
  assert.deepEqual(next.dailyDone, ['2026-12-19']);
});

test('a backup round-trips through the shared format and is rebuilt from known fields', () => {
  const data = { seed: 'KX7Q2M9D', solved: [1, 2, 5], notebook: [1, 2, 5], bonusDone: ['hashing' as const], dailyDone: ['2026-12-19'], introSeen: true, sound: true, music: true };
  const text = JSON.stringify(buildBackup('tencryption', DATA_VERSION, data));
  const read = readBackup(text, 'tencryption', 'Tencryption');
  assert.ok(read.ok);
  assert.equal(read.dataVersion, DATA_VERSION);
  assert.deepEqual(sanitizeData(read.data), data);
  assert.equal(readBackup(JSON.stringify(buildBackup('pffft', 1, {})), 'tencryption').ok, false);
});

test('backups with unsafe keys are refused', () => {
  const text = '{"format":"horse-pocket-backup","version":1,"apps":{"tencryption":{"version":1,"data":{"__proto__":{"sound":false}}}}}';
  const read = readBackup(text, 'tencryption', 'Tencryption');
  assert.equal(read.ok, false);
  assert.equal(read.ok ? '' : read.reason, 'unsafe');
  const ctor = '{"format":"horse-pocket-backup","version":1,"apps":{"tencryption":{"version":1,"data":{"constructor":{"prototype":{}}}}}}';
  assert.equal(readBackup(ctor, 'tencryption').ok, false);
});

test('Reset covers only Tencryption keys and caches', () => {
  const plan = createResetPlan({ appId: 'tencryption', basePath: '/tencryption/' });
  assert.ok(plan.ownsKey('tencryption_legal_ack_v1'));
  assert.ok(plan.ownsKey('tencryption_anything'));
  assert.ok(!plan.ownsKey('pffft_legal_ack_v1'));
  assert.ok(!plan.ownsKey('tencryptionx'));
  assert.equal(plan.cachePrefix, 'tencryption-');
  assert.equal(plan.basePath, '/tencryption/');
  assert.equal(typeof plan.extra, 'function');
});

test('0.1.0 and 0.1.1 saves and backups load unchanged, with no bonus files yet', () => {
  const old = { seed: 'KX7Q2M9D', solved: [1, 2, 3, 4], notebook: [1, 2, 3, 4], dailyDone: ['2026-12-19', '2026-12-20'], introSeen: true, sound: false };
  const d = sanitizeData(old);
  assert.deepEqual(d, { ...old, bonusDone: [], music: true });
  assert.ok(d && isLevelOpen(d, 5), 'File 5 opens for a run that cracked File 4');
  assert.ok(d && !isLevelOpen(d, 6));
  // A version 1 backup (from 0.1.x) still imports.
  const text = JSON.stringify(buildBackup('tencryption', 1, old));
  const read = readBackup(text, 'tencryption', 'Tencryption');
  assert.ok(read.ok);
  assert.ok(read.dataVersion <= DATA_VERSION);
  assert.deepEqual(sanitizeData(read.data), { ...old, bonusDone: [], music: true });
  assert.equal(DATA_VERSION, 2);
});

test('files 1–10 open in order, bonus files are tracked by id, and the title reveal waits for File 10', () => {
  let d = { ...EMPTY_DATA, seed: 'KX7Q2M9D' };
  for (let level = 1; level <= 10; level++) {
    assert.ok(isLevelOpen(d, level));
    assert.ok(level === 10 || !isLevelOpen(d, level + 1));
    assert.ok(!isRevealUnlocked(d), 'locked before File 10');
    d = markSolved(d, level);
  }
  assert.ok(isRevealUnlocked(d));
  assert.ok(isRevealUnlocked(startRun(d, 'ABCD2345')), 'a new seed keeps the replay');
  d = markBonusDone(markBonusDone(markBonusDone(d, 'stego'), 'hashing'), 'stego');
  assert.deepEqual(d.bonusDone, ['hashing', 'stego']);
  assert.deepEqual(startRun(d, 'ABCD2345').bonusDone, ['hashing', 'stego']);
  assert.deepEqual(sanitizeData({ bonusDone: ['stego', 'nope', 3, 'stego'] })?.bonusDone, ['stego']);
  assert.deepEqual(sanitizeData({ bonusDone: 'hashing' })?.bonusDone, []);
  assert.deepEqual(sanitizeData({ solved: [10] })?.notebook, [10]);
});

test('music defaults on, and the old sound setting carries over as Sound effects', () => {
  assert.equal(EMPTY_DATA.music, true);
  assert.equal(sanitizeData({})?.music, true);
  assert.equal(sanitizeData({ music: false })?.music, false);
  assert.equal(sanitizeData({ music: 'no' })?.music, true);
  // Saves from before music existed: muted stays muted for effects, music starts on.
  assert.equal(sanitizeData({ sound: false })?.sound, false);
  assert.equal(sanitizeData({ sound: false })?.music, true);
  assert.equal(sanitizeData({ sound: true, music: false })?.sound, true);
  assert.equal(sanitizeData({ sound: true, music: false })?.music, false);
});

test('Continue shows only while a run is under way', () => {
  let d = { ...EMPTY_DATA, seed: 'KX7Q2M9D' };
  assert.equal(continueLevel(d), null, 'no file cracked yet');
  d = markSolved(d, 1);
  assert.equal(continueLevel(d), 2);
  d = markSolved(d, 2);
  assert.equal(continueLevel(d), 3);
  for (let level = 3; level <= 10; level++) d = markSolved(d, level);
  assert.equal(continueLevel(d), null, 'all files cracked');
  assert.equal(continueLevel(startRun(d, 'ABCD2345')), null, 'a new seed starts fresh');
});
