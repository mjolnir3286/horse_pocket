// Vite plugin that adds Bleat's speech model files to the build (#154).
//
// It copies the verified files from models-cache/ (see scripts/models.mjs) and ONNX Runtime's WebAssembly
// file from node_modules into dist/models/<pack>/, splits any file over PART_SIZE into numbered pieces
// (under the 25 MB per-file limit of Cloudflare's static hosting, so the pack can be served there too), and writes manifest.json with each file's size, SHA-256 and pieces.
// The app downloads the pieces, joins them, checks the SHA-256 and keeps the set in IndexedDB.
// It also adds the model licenses to licenses.txt.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

/** Largest piece served, in bytes: under the 25 MB per-file limit of Cloudflare's static hosting, with room to spare. */
export const PART_SIZE = 20 * 1000 * 1000;
/** ONNX Runtime's plain WebAssembly build (no WebGPU), single-threaded: the site isn't cross-origin isolated. */
export const ORT_WASM = 'ort-wasm-simd-threaded.wasm';

/**
 * Worker builds are separate bundles that the shared licenseNotices plugin doesn't see. This plugin, added to
 * Vite's worker.plugins, collects the npm packages bundled into the worker into `names` (a list the main
 * build's licenseNotices gets as `extra`; workers are built before the main bundle is written). A nested copy
 * is listed by its path under node_modules (for example `onnxruntime-web/node_modules/onnxruntime-common`), so
 * the notice shows the version really bundled.
 */
export function workerPackages(names, appRoot) {
  const top = path.join(appRoot, 'node_modules');
  return {
    name: 'bleat-worker-packages',
    apply: 'build',
    generateBundle(_options, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type !== 'chunk') continue;
        for (const id of file.moduleIds ?? []) {
          const clean = id.replace(/^\0/, '').split('?')[0].replace(/\\/g, '/');
          const at = clean.lastIndexOf('/node_modules/');
          if (at < 0) continue;
          const rest = clean.slice(at + '/node_modules/'.length).split('/');
          const pkg = rest[0]?.startsWith('@') ? rest.slice(0, 2).join('/') : rest[0];
          if (!pkg || pkg === '.vite') continue;
          const rel = path.relative(top, clean.slice(0, at + '/node_modules/'.length) + pkg).split(path.sep).join('/');
          const name = rel.startsWith('..') ? pkg : rel;
          if (!names.includes(name)) names.push(name);
        }
      }
    },
  };
}

/** Splits a file's bytes into pieces of at most partSize. Pure. */
export function splitParts(key, size, partSize = PART_SIZE) {
  if (size <= partSize) return [{ name: key, start: 0, end: size }];
  const parts = [];
  for (let start = 0, i = 0; start < size; start += partSize, i++) {
    parts.push({ name: `${key}.part${i}`, start, end: Math.min(size, start + partSize) });
  }
  return parts;
}

/** The files that make up a pack, as { key, from } pairs. */
export function packFiles(lock, cacheDir, ortDir) {
  const files = [{ key: `ort/${ORT_WASM}`, from: path.join(ortDir, ORT_WASM) }];
  for (const model of lock.models) {
    for (const file of model.files) files.push({ key: `${model.dir}/${file.path}`, from: path.join(cacheDir, model.dir, file.path), sha256: file.sha256 });
  }
  return files;
}

export function modelNotices(lock, licenseText) {
  const lines = ['', '================================================================================', 'Speech models (served from this site, downloaded to your device when you first use Voice)', ''];
  for (const model of lock.models) {
    lines.push(`${model.repo} at ${model.revision}: ${model.license}`);
  }
  lines.push('', licenseText.trim(), '');
  return lines.join('\n');
}

/** Whisper's license (github.com/openai/whisper, LICENSE), which covers the model weights. */
export const WHISPER_LICENSE = `Whisper (tiny.en) model weights: MIT License

Copyright (c) 2022 OpenAI

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

/**
 * @param {{ appRoot: string, lock: any }} options
 */
export function bleatModels({ appRoot, lock }) {
  const cacheDir = path.join(appRoot, 'models-cache');
  let outDir = path.join(appRoot, 'dist');
  return {
    name: 'bleat-models',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    generateBundle(_options, bundle) {
      const asset = bundle['licenses.txt'];
      if (!asset || asset.type !== 'asset') this.error('licenses.txt is missing: put bleatModels after licenseNotices');
      const silero = readFileSync(path.join(cacheDir, 'silero', 'LICENSE'), 'utf8');
      asset.source = String(asset.source) + modelNotices(lock, `${WHISPER_LICENSE}\n\nSilero VAD: ${silero.trim()}`);
    },
    writeBundle() {
      const require = createRequire(path.join(appRoot, 'package.json'));
      // The package's exports hide package.json; its CommonJS entry sits in dist/.
      const ortDir = path.dirname(require.resolve('onnxruntime-web'));
      const files = packFiles(lock, cacheDir, ortDir);
      const packDir = path.join(outDir, 'models', lock.pack);
      rmSync(path.join(outDir, 'models'), { recursive: true, force: true });
      const manifest = { pack: lock.pack, files: [] };
      for (const file of files) {
        if (!existsSync(file.from)) throw new Error(`Missing ${file.from}. Run "node scripts/models.mjs fetch".`);
        const buf = readFileSync(file.from);
        const sha256 = createHash('sha256').update(buf).digest('hex');
        if (file.sha256 && sha256 !== file.sha256) throw new Error(`Checksum mismatch for ${file.key}`);
        const parts = splitParts(file.key, buf.length);
        for (const part of parts) {
          const dest = path.join(packDir, part.name);
          mkdirSync(path.dirname(dest), { recursive: true });
          writeFileSync(dest, buf.subarray(part.start, part.end));
        }
        manifest.files.push({ key: file.key, size: buf.length, sha256, parts: parts.map((p) => p.name) });
      }
      writeFileSync(path.join(packDir, 'manifest.json'), JSON.stringify(manifest));
    },
  };
}
