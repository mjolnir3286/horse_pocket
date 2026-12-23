import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { helpMd, licenseNotices, securityMeta } from '@hp/shared/vite';
import { hpSubdomain } from '../../scripts/cloudflare/subdomain.mjs';
import subdomain from './subdomain.json' with { type: 'json' };

/**
 * Content-Security-Policy for the built site. Every host must be listed here, and a new host needs
 * approval first. Couch talks only to its relay (TMDB and TVmaze JSON, #259), TMDB images, and TVmaze images.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://image.tmdb.org https://static.tvmaze.com",
  "connect-src 'self' https://relay.horsepocket.com",
  "font-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];
// Couch keeps its earlier referrer policy (the shared default is 'same-origin').
const REFERRER = 'strict-origin-when-cross-origin';

const appRoot = fileURLToPath(new URL('.', import.meta.url));
const sharedRoot = fileURLToPath(new URL('../../packages/shared', import.meta.url));

// HELP.md lists the icon names it may use. Keep them in sync with HELP_ICONS in src/config/help.tsx.
const HELP_ICON_NAMES = [
  'ArrowLeftRight',
  'Backup',
  'Bell',
  'BellRing',
  'Bookmark',
  'BookmarkCheck',
  'Check',
  'CheckCircle2',
  'Download',
  'Eye',
  'FileDown',
  'Film',
  'Layers',
  'ListMinus',
  'ListMusic',
  'ListPlus',
  'MoreVertical',
  'RotateCcw',
  'Rss',
  'Season',
  'Sparkles',
  'SquareCheck',
  'TrendingUp',
];

export default defineConfig({
  // Must match BASE_PATH in src/config/site.ts.
  // Must match BASE_PATH in src/config/site.ts. HP_SUBDOMAIN=1 builds at '/' instead (hpSubdomain).
  base: '/couch/',
  // The shared snapshot is a symlink with no node_modules of its own.
  resolve: { dedupe: ['react', 'react-dom', 'lucide-react'] },
  plugins: [react(), securityMeta({ csp: CSP, referrer: REFERRER }), helpMd({ icons: HELP_ICON_NAMES }), licenseNotices({ appName: 'Couch' }), hpSubdomain(subdomain)],
  build: { outDir: 'dist' },
  server: { host: '0.0.0.0', port: 4173, fs: { allow: [appRoot, sharedRoot] } },
  preview: { host: '0.0.0.0', port: 4173 },
});
