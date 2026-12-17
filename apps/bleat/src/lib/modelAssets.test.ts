import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
// @ts-expect-error plain .mjs build script without types
import { PART_SIZE, splitParts, workerPackages } from '../../scripts/modelAssets.mjs';

test('large model files are split into pieces under 25 MB', () => {
  assert.ok(PART_SIZE < 25 * 1024 * 1024);
  assert.deepEqual(splitParts('a.json', 10), [{ name: 'a.json', start: 0, end: 10 }]);
  const parts = splitParts('big.onnx', 45_000_000) as { name: string; start: number; end: number }[];
  assert.deepEqual(parts.map((p) => p.name), ['big.onnx.part0', 'big.onnx.part1', 'big.onnx.part2']);
  assert.equal(parts.at(-1)?.end, 45_000_000);
  for (const p of parts) assert.ok(p.end - p.start <= PART_SIZE);
});

test('the model pin is exact: full commit hashes and a checksum for every file', () => {
  const lock = JSON.parse(readFileSync(new URL('../../models.lock.json', import.meta.url), 'utf8'));
  assert.match(lock.pack, /^[a-z0-9.-]+$/);
  for (const model of lock.models) {
    assert.match(model.revision, /^[0-9a-f]{40}$/);
    for (const file of model.files) assert.match(file.sha256, /^[0-9a-f]{64}$/, file.path);
  }
});

test('the worker build reports its bundled packages for licenses.txt', () => {
  const names = ['onnxruntime-web'];
  const plugin = workerPackages(names, '/app');
  plugin.generateBundle({}, {
    'w.js': { type: 'chunk', moduleIds: ['/app/node_modules/@huggingface/transformers/dist/x.js', '/app/node_modules/onnxruntime-web/node_modules/onnxruntime-common/dist/y.js', '/app/src/speech/speech.worker.ts', '/app/node_modules/onnxruntime-web/dist/z.js'] },
    'a.wasm': { type: 'asset' },
  });
  assert.deepEqual(names, ['onnxruntime-web', '@huggingface/transformers', 'onnxruntime-web/node_modules/onnxruntime-common']);
});
