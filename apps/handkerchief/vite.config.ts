import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { helpMd, licenseNotices, securityMeta } from '@hp/shared/vite';
import { hpSubdomain } from '../../scripts/cloudflare/subdomain.mjs';
import subdomain from './subdomain.json' with { type: 'json' };

/**
 * Content-Security-Policy for the built site. Every host must be listed here, and a new host needs
 * approval first. Handkerchief allows only its own files and makes no network calls.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "connect-src 'self' data: blob:",
  "font-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];

const appRoot = fileURLToPath(new URL('.', import.meta.url));
const sharedRoot = fileURLToPath(new URL('../../packages/shared', import.meta.url));

export default defineConfig({
  // Must match BASE_PATH in src/config/site.ts. HP_SUBDOMAIN=1 builds at '/' instead (hpSubdomain).
  base: '/handkerchief/',
  // The shared snapshot is a symlink with no node_modules of its own.
  resolve: { dedupe: ['react', 'react-dom', 'lucide-react'] },
  // HELP.md lists the icon names it may use. Keep them in sync with HELP_ICONS in src/config/help.tsx.
  plugins: [
    react(),
    securityMeta({ csp: CSP }),
    helpMd({ icons: ['Play', 'Home', 'LayoutDashboard', 'LayoutGrid', 'Plus', 'PaintRoller', 'RotateCw', 'BringToFront', 'BookmarkPlus', 'Grid2x2', 'Armchair', 'Shapes', 'Share2', 'FileUp', 'FileDown'] }),
    licenseNotices({ appName: 'Handkerchief' }),
    hpSubdomain(subdomain),
  ],
  build: { outDir: 'dist' },
  server: { host: '0.0.0.0', port: 4196, fs: { allow: [appRoot, sharedRoot] } },
  preview: { host: '0.0.0.0', port: 4196 },
});
