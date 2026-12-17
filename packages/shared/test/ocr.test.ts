import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  DEFAULT_OCR_STATUS_TEXT,
  createOcrReader,
  fitWithin,
  ocrAssetPaths,
  ocrCachePath,
  ocrStatusText,
  stretchRange,
} from '../src/web/ocr.ts';
// @ts-ignore plain .mjs with a .d.mts next to it
import { OCR_CORE_FILES, copyOcrAssets, planOcrAssets } from '../src/vite/ocrAssets.mjs';

test('cache path is per app and rejects odd names', () => {
  assert.equal(ocrCachePath('shed'), 'shed-ocr');
  assert.equal(ocrCachePath('loft'), 'loft-ocr');
  for (const bad of ['', 'Shed', 'a b', '../x', 'shed-ocr', '1app']) assert.throws(() => ocrCachePath(bad), bad);
});

test('asset paths all live under the app\'s own ocr/ folder', () => {
  const p = ocrAssetPaths((path) => `https://example.test/horse_pocket/shed/${path}`);
  assert.deepEqual(p, {
    workerPath: 'https://example.test/horse_pocket/shed/ocr/worker.min.js',
    corePath: 'https://example.test/horse_pocket/shed/ocr/core/',
    langPath: 'https://example.test/horse_pocket/shed/ocr/lang',
  });
});

test('status text maps known statuses and falls back to Working', () => {
  assert.equal(ocrStatusText('loading tesseract core'), 'Loading reader');
  assert.equal(ocrStatusText('recognizing text', { 'recognizing text': 'Reading label' }), 'Reading label');
  assert.equal(ocrStatusText('something new'), 'Working');
  assert.ok(Object.keys(DEFAULT_OCR_STATUS_TEXT).length >= 5);
});

test('fitWithin shrinks the long side, never upscales', () => {
  assert.deepEqual(fitWithin(4000, 3000, 2000), { width: 2000, height: 1500 });
  assert.deepEqual(fitWithin(3000, 4000, 2000), { width: 1500, height: 2000 });
  assert.deepEqual(fitWithin(800, 600, 2000), { width: 800, height: 600 });
  assert.deepEqual(fitWithin(10000, 1, 2000), { width: 2000, height: 1 });
});

test('stretchRange finds the 2% tails', () => {
  const hist = new Uint32Array(256);
  hist[40] = 100;
  hist[200] = 900;
  assert.deepEqual(stretchRange(hist, 1000), { lo: 40, hi: 200 });
  assert.deepEqual(stretchRange(new Uint32Array(256), 0), { lo: 0, hi: 255 });
});

test('reader is lazy, loads once, passes the app cache name and local asset paths, and applies parameters', async () => {
  let loads = 0;
  const created: Array<{ lang: string; oem: unknown; options: Record<string, any> }> = [];
  const params: Array<Record<string, string | number>> = [];
  const canvas = {} as HTMLCanvasElement;
  const reader = createOcrReader({
    app: 'loft',
    loadTesseract: async () => {
      loads++;
      return {
        OEM: { LSTM_ONLY: 1 },
        PSM: { SINGLE_BLOCK: 6 },
        createWorker: async (lang: string, oem: unknown, options: Record<string, any>) => {
          created.push({ lang, oem, options });
          return {
            setParameters: async (p: Record<string, string | number>) => void params.push(p),
            recognize: async (img: unknown) => {
              assert.equal(img, canvas);
              options.logger({ status: 'recognizing text', progress: 0.5 });
              return { data: { text: 'hello' } };
            },
          };
        },
      };
    },
    absoluteAssetUrl: (p) => `/base/${p}`,
    parameters: ({ PSM }) => ({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: '1' }),
    prepareImage: async () => canvas,
  });
  assert.equal(loads, 0, 'nothing loads when the reader is created');
  assert.equal(reader.cachePath, 'loft-ocr');

  const seen: string[] = [];
  assert.equal(await reader.read(new Blob(['a']), (p) => seen.push(`${p.status}:${p.progress}`)), 'hello');
  assert.equal(await reader.read(new Blob(['b'])), 'hello');
  assert.equal(loads, 1);
  assert.equal(created.length, 1);
  assert.deepEqual(seen, ['Preparing photo:0', 'Reading text:0.5']);
  const { lang, oem, options } = created[0];
  assert.equal(lang, 'eng');
  assert.equal(oem, 1);
  assert.equal(options.cachePath, 'loft-ocr');
  assert.equal(options.workerPath, '/base/ocr/worker.min.js');
  assert.equal(options.corePath, '/base/ocr/core/');
  assert.equal(options.langPath, '/base/ocr/lang');
  assert.equal(options.workerBlobURL, false);
  assert.deepEqual(params, [{ tessedit_pageseg_mode: 6, preserve_interword_spaces: '1' }]);
});

test('a failed load can be retried', async () => {
  let tries = 0;
  const reader = createOcrReader({
    app: 'shed',
    loadTesseract: async () => {
      if (++tries === 1) throw new Error('offline');
      return {
        OEM: { LSTM_ONLY: 1 },
        PSM: {},
        createWorker: async () => ({ setParameters: async () => undefined, recognize: async () => ({ data: {} }) }),
      };
    },
    absoluteAssetUrl: (p) => p,
    prepareImage: async () => ({}) as HTMLCanvasElement,
  });
  await assert.rejects(reader.read(new Blob(['a'])), /offline/);
  assert.equal(await reader.read(new Blob(['a'])), '');
  assert.equal(tries, 2);
});

test('plan lists the worker, its license notices, three cores, and the model, all inside outDir', () => {
  const plan = planOcrAssets({ tesseractDir: '/n/tesseract.js', coreDir: '/n/core', langDir: '/n/data', outDir: '/app/public/ocr' });
  assert.equal(plan.length, 3 + OCR_CORE_FILES.length);
  assert.deepEqual(plan[0], { from: '/n/tesseract.js/dist/worker.min.js', to: '/app/public/ocr/worker.min.js' });
  assert.deepEqual(plan[1], { from: '/n/tesseract.js/dist/worker.min.js.LICENSE.txt', to: '/app/public/ocr/worker.min.js.LICENSE.txt' });
  assert.deepEqual(plan.at(-1), {
    from: '/n/data/4.0.0_best_int/eng.traineddata.gz',
    to: '/app/public/ocr/lang/eng.traineddata.gz',
  });
  for (const { to } of plan) assert.ok(to.startsWith('/app/public/ocr/'));
});

function fakeApp(prefix = 'hp-ocr-'): string {
  const root = mkdtempSync(join(tmpdir(), prefix));
  const pkg = (rel: string, files: Record<string, string>) => {
    const dir = join(root, 'node_modules', rel);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: rel, version: '1.0.0' }));
    for (const [f, body] of Object.entries(files)) {
      mkdirSync(join(dir, f, '..'), { recursive: true });
      writeFileSync(join(dir, f), body);
    }
  };
  writeFileSync(join(root, 'package.json'), '{"name":"fake-app"}');
  pkg('tesseract.js', { 'dist/worker.min.js': 'worker', 'dist/worker.min.js.LICENSE.txt': 'notices' });
  pkg('tesseract.js-core', Object.fromEntries(OCR_CORE_FILES.map((f: string) => [f, 'core'])));
  pkg('@tesseract.js-data/eng', { '4.0.0_best_int/eng.traineddata.gz': 'model' });
  return root;
}

test('copyOcrAssets rebuilds public/ocr from the app\'s own node_modules', () => {
  const root = fakeApp();
  const out = join(root, 'public', 'ocr');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'stale.txt'), 'old');
  copyOcrAssets({ appRoot: root, quiet: true });
  assert.ok(existsSync(join(out, 'worker.min.js')));
  assert.ok(existsSync(join(out, 'worker.min.js.LICENSE.txt')));
  assert.ok(!existsSync(join(out, 'stale.txt')), 'old files are removed');
  assert.deepEqual(readdirSync(join(out, 'core')).sort(), [...OCR_CORE_FILES].sort());
  assert.ok(existsSync(join(out, 'lang', 'eng.traineddata.gz')));
});

test('copyOcrAssets fails on a missing file and a bad language name', () => {
  const root = fakeApp();
  assert.throws(() => copyOcrAssets({ appRoot: root, lang: '../x', quiet: true }), /Unexpected language/);
  assert.throws(() => copyOcrAssets({ quiet: true } as never), /appRoot/);
  rmSync(join(root, 'node_modules', 'tesseract.js-core', OCR_CORE_FILES[0]));
  assert.throws(() => copyOcrAssets({ appRoot: root, quiet: true }), /Missing/);
});

test('copyOcrAssets works in a folder with a space, from a path or a file: URL', () => {
  const root = fakeApp('hp ocr ');
  assert.ok(root.includes(' '));
  const out = join(root, 'public', 'ocr');
  copyOcrAssets({ appRoot: root, quiet: true });
  assert.ok(existsSync(join(out, 'worker.min.js')));
  rmSync(out, { recursive: true });
  // What an app script passes: new URL('..', import.meta.url) becomes a path with fileURLToPath.
  const fromUrl = pathToFileURL(`${root}/`);
  assert.ok(fromUrl.pathname.includes('%20'), 'URL.pathname keeps %20, which is why it is not used');
  copyOcrAssets({ appRoot: fileURLToPath(fromUrl), quiet: true });
  assert.ok(existsSync(join(out, 'lang', 'eng.traineddata.gz')));
  rmSync(out, { recursive: true });
  copyOcrAssets({ appRoot: fromUrl, quiet: true });
  assert.ok(existsSync(join(out, 'core', OCR_CORE_FILES[0])));
});
