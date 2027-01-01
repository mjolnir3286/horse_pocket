import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { helpMd, licenseNotices, securityMeta } from '@hp/shared/vite';
import { hpSubdomain } from '../../scripts/cloudflare/subdomain.mjs';
import subdomain from './subdomain.json' with { type: 'json' };

/**
 * Content-Security-Policy for the built site. Every host must be listed here, and a new host needs
 * approval first. Shed runs label reading (OCR) on the device: Tesseract's WebAssembly needs
 * 'wasm-unsafe-eval', and camera frames and photos use blob: and mediastream:. The only network host is the Horse Pocket relay
 * (couch-relay), for food search and barcode lookup (#40); it must match FOOD_RELAY_URL in src/config/foodSearch.ts.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob: mediastream:",
  "connect-src 'self' data: blob: https://relay.horsepocket.com",
  "font-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];

const appRoot = fileURLToPath(new URL('.', import.meta.url));
const sharedRoot = fileURLToPath(new URL('../../packages/shared', import.meta.url));

// HELP.md lists the icon names it may use. Keep them in sync with HELP_ICONS in src/config/help.tsx.
const HELP_ICON_NAMES = [
  'Apple',
  'MoreVertical',
  'BookOpen',
  'CalendarDays',
  'Camera',
  'Check',
  'CircleCheck',
  'Clock',
  'CopyPlus',
  'Download',
  'Droplets',
  'FileDown',
  'Flashlight',
  'Frame',
  'Hand',
  'History',
  'ImageUp',
  'Info',
  'Keyboard',
  'Lightbulb',
  'Minus',
  'NotebookPen',
  'Pill',
  'Plus',
  'Repeat2',
  'RotateCcw',
  'Scale',
  'Search',
  'SunMedium',
  'Target',
  'Trash2',
  'TriangleAlert',
  'UserRound',
  'Utensils',
];

export default defineConfig({
  // Must match BASE_PATH in src/config/site.ts.
  // Must match BASE_PATH in src/config/site.ts. HP_SUBDOMAIN=1 builds at '/' instead (hpSubdomain).
  base: '/shed/',
  // The shared snapshot is a symlink with no node_modules of its own.
  resolve: { dedupe: ['react', 'react-dom', 'lucide-react'] },
  plugins: [react(), securityMeta({ csp: CSP }), helpMd({ icons: HELP_ICON_NAMES }), licenseNotices({ appName: 'Shed', extra: ['tesseract.js', 'tesseract.js-core', '@tesseract.js-data/eng'] }), hpSubdomain(subdomain)],
  build: { outDir: 'dist' },
  server: { host: '0.0.0.0', port: 4175, fs: { allow: [appRoot, sharedRoot] } },
  preview: { host: '0.0.0.0', port: 4175 },
});
