/**
 * Copy Tesseract.js's worker, WebAssembly cores, and a language model into an
 * app's `public/ocr/`, so the app serves them itself and never loads them from
 * a CDN. Run it from the app's own script (`npm run dev` and `npm run build`)
 * and keep `public/ocr/` in the app's `.gitignore`.
 *
 *   import { fileURLToPath } from 'node:url';
 *   import { copyOcrAssets } from '@hp/shared/ocr-assets';
 *   copyOcrAssets({ appRoot: fileURLToPath(new URL('..', import.meta.url)) });
 *
 * Use `fileURLToPath`, not `URL.pathname`: the latter keeps `%20` for a space and breaks paths with spaces.
 * `appRoot` may also be a `file:` URL, which is converted the same way.
 *
 * The app depends on `tesseract.js`, `tesseract.js-core` (a dependency of
 * tesseract.js), and `@tesseract.js-data/<lang>`. They are looked up from the
 * app's own `node_modules`, not from this package.
 */
import { copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** LSTM-only cores (readers run OEM.LSTM_ONLY). Tesseract picks one by browser support. */
export const OCR_CORE_FILES = [
  'tesseract-core-lstm.wasm.js',
  'tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-relaxedsimd-lstm.wasm.js',
];

/** "best_int" model: LSTM-only, small (English is about 3 MB gzipped), good accuracy for printed text. */
export const OCR_LANG_VARIANT = '4.0.0_best_int';

/**
 * The files to copy, as `{ from, to }` pairs of absolute paths. Pure: it only
 * joins paths, so it can be tested without Tesseract installed.
 */
export function planOcrAssets({ tesseractDir, coreDir, langDir, outDir, lang = 'eng', cores = OCR_CORE_FILES, langVariant = OCR_LANG_VARIANT }) {
  return [
    { from: join(tesseractDir, 'dist', 'worker.min.js'), to: join(outDir, 'worker.min.js') },
    // The worker's bundled license notices, which worker.min.js points to (#248).
    { from: join(tesseractDir, 'dist', 'worker.min.js.LICENSE.txt'), to: join(outDir, 'worker.min.js.LICENSE.txt') },
    ...cores.map((f) => ({ from: join(coreDir, f), to: join(outDir, 'core', f) })),
    {
      from: join(langDir, langVariant, `${lang}.traineddata.gz`),
      to: join(outDir, 'lang', `${lang}.traineddata.gz`),
    },
  ];
}

/**
 * Rebuild `<appRoot>/public/ocr/` from the app's installed Tesseract packages.
 * Throws if a file is missing. Returns the output folder.
 */
export function copyOcrAssets({ appRoot, lang = 'eng', outDir, quiet = false } = {}) {
  if (!appRoot) throw new Error('copyOcrAssets needs appRoot');
  if (appRoot instanceof URL) appRoot = fileURLToPath(appRoot);
  outDir ??= join(appRoot, 'public', 'ocr');
  if (!/^[a-z]{3}(_[a-z]+)?$/i.test(lang)) throw new Error(`Unexpected language name "${lang}"`);
  const require = createRequire(join(appRoot, 'package.json'));
  const plan = planOcrAssets({
    tesseractDir: dirname(require.resolve('tesseract.js/package.json')),
    coreDir: dirname(require.resolve('tesseract.js-core/package.json')),
    langDir: dirname(require.resolve(`@tesseract.js-data/${lang}/package.json`)),
    outDir,
    lang,
  });
  for (const { from } of plan) if (!existsSync(from)) throw new Error(`Missing ${from}`);

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(join(outDir, 'core'), { recursive: true });
  mkdirSync(join(outDir, 'lang'), { recursive: true });
  for (const { from, to } of plan) copyFileSync(from, to);
  if (!quiet) console.log('OCR assets copied to public/ocr/');
  return outDir;
}
