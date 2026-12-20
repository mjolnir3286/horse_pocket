import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildBackup, readBackup } from '../../../../packages/shared/published/0.25.2/src/core/backup/format.ts';
import { createResetPlan } from '../../../../packages/shared/published/0.25.2/src/core/reset.ts';
import { DATA_VERSION, EMPTY_DATA, isLevelOpen, markDailyDone, markSolved, sanitizeData, startRun } from './data.ts';

test('sanitizeData keeps known fields only and fixes bad values', () => {
  assert.deepEqual(sanitizeData({}), EMPTY_DATA);
  const d = sanitizeData({
    seed: 'KX7Q2M9D',
    solved: [2, 1, 1, 9, 'x'],
    notebook: [3],
    dailyDone: ['2026-12-19', '2026-12-18', 'nope', '2026-12-19', 5],
    introSeen: true,
    sound: false,
    extra: 1,
  });
  assert.deepEqual(d, { seed: 'KX7Q2M9D', solved: [1, 2], notebook: [1, 2, 3], dailyDone: ['2026-12-18', '2026-12-19'], introSeen: true, sound: false });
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
  const data = { seed: 'KX7Q2M9D', solved: [1, 2], notebook: [1, 2], dailyDone: ['2026-12-19'], introSeen: true, sound: true };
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
