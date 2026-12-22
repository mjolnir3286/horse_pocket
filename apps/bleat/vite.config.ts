import { readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { helpMd, licenseNotices, securityMeta } from '@hp/shared/vite';
import { hpSubdomain } from '../../scripts/cloudflare/subdomain.mjs';
import subdomain from './subdomain.json' with { type: 'json' };
import { bleatModels, ORT_WASM, workerPackages } from './scripts/modelAssets.mjs';
import { HELP_ICON_NAMES } from './src/config/helpIcons.ts';

/**
 * Content-Security-Policy for the built site. Every host must be listed here, and a new host needs
 * approval first. Bleat allows only its own files. Speech-to-text runs WebAssembly ('wasm-unsafe-eval')
 * in a worker, the same as Shed's text reading (#154); recordings are decoded from blob: and the mic is mediastream:.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob: mediastream:",
  "connect-src 'self' data: blob:",
  "font-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];

const appRoot = fileURLToPath(new URL('.', import.meta.url));
const sharedRoot = fileURLToPath(new URL('../../packages/shared', import.meta.url));
const pinned = JSON.parse(readFileSync(new URL('./models.lock.json', import.meta.url), 'utf8'));
// ONNX Runtime's WebAssembly file ships in the pack too, so its version is part of the pack name: a new
// version makes devices download the matching file.
const ortVersion: string = JSON.parse(readFileSync(new URL('./node_modules/onnxruntime-web/package.json', import.meta.url), 'utf8')).version;
const lock = { ...pinned, pack: `${pinned.pack}-ort-${ortVersion}` };
// For the Voice tab line "Speech-to-text model: <name> <size>": the speech-to-text model's name, and the whole
// download's size (the model files in models.lock.json plus ONNX Runtime's WebAssembly file, which ships with them).
const SPEECH_MODEL_NAME = 'Whisper tiny.en';
const ortWasmBytes = statSync(path.join(path.dirname(createRequire(import.meta.url).resolve('onnxruntime-web')), ORT_WASM)).size;
const modelBytes = pinned.models.reduce((n: number, m: { files: { size: number }[] }) => n + m.files.reduce((s, f) => s + f.size, 0), 0);
const modelSize = `${Math.round((modelBytes + ortWasmBytes) / 1_000_000)} MB`;
// Packages whose licenses go in licenses.txt beyond the main bundle: ONNX Runtime (its WebAssembly file is
// copied into the pack) plus whatever the speech worker bundles (filled in by workerPackages).
const licenseExtra = ['onnxruntime-web'];

export default defineConfig({
  // Must match BASE_PATH in src/config/site.ts.
  // Must match BASE_PATH in src/config/site.ts. HP_SUBDOMAIN=1 builds at '/' instead (hpSubdomain).
  base: '/bleat/',
  define: {
    __BLEAT_MODEL_PACK__: JSON.stringify(lock.pack),
    __BLEAT_MODEL_NAME__: JSON.stringify(SPEECH_MODEL_NAME),
    __BLEAT_MODEL_SIZE__: JSON.stringify(modelSize),
  },
  resolve: {
    // The shared snapshot is a symlink with no node_modules of its own.
    dedupe: ['react', 'react-dom', 'lucide-react'],
    // Transformers.js asks for ONNX Runtime's WebGPU build, whose WebAssembly file is about 27 MB. Bleat uses
    // the plain WebAssembly build (CPU, about 14 MB) instead, so one smaller ONNX Runtime serves Whisper and Silero VAD.
    alias: [{ find: /^onnxruntime-web\/webgpu$/, replacement: 'onnxruntime-web/wasm' }],
  },
  worker: { format: 'es', plugins: () => [workerPackages(licenseExtra, appRoot)] },
  // HELP.md lists the icon names it may use. Keep them in sync with HELP_ICONS in src/config/help.tsx.
  plugins: [
    react(),
    securityMeta({ csp: CSP }),
    helpMd({ icons: HELP_ICON_NAMES }),
    licenseNotices({ appName: 'Bleat', extra: licenseExtra }),
    bleatModels({ appRoot, lock }),
    hpSubdomain(subdomain),
  ],
  build: { outDir: 'dist', chunkSizeWarningLimit: 1500 },
  server: { host: '0.0.0.0', port: 4180, fs: { allow: [appRoot, sharedRoot] } },
  preview: { host: '0.0.0.0', port: 4180 },
});
