import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { helpMd, licenseNotices, securityMeta } from '@hp/shared/vite';
import { hpSubdomain } from '../../scripts/cloudflare/subdomain.mjs';
import subdomain from './subdomain.json' with { type: 'json' };

/**
 * Content-Security-Policy for the built site. Every host must be listed here, and a new host needs
 * approval first. Loft calls Open Library's public JSON APIs through the Horse Pocket relay (no key, #259) for search,
 * authors, book details, and when the daily lists file is missing or stale. Covers come from the
 * Covers API. Most covers redirect to the Internet Archive, so img-src also allows archive.org and
 * *.us.archive.org (approved in #19). connect-src is the relay only. The daily lists also
 * come from the relay.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://covers.openlibrary.org https://archive.org https://*.us.archive.org",
  "connect-src 'self' https://relay.horsepocket.com",
  "font-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];

const appRoot = fileURLToPath(new URL('.', import.meta.url));
const sharedRoot = fileURLToPath(new URL('../../packages/shared', import.meta.url));

// HELP.md lists the icon names it may use. Keep them in sync with HELP_ICONS in src/config/help.tsx.
const HELP_ICON_NAMES = ['Bell', 'BookMarked', 'Bookmark', 'CalendarClock', 'Check', 'Compass', 'Copy', 'Download', 'EyeOff', 'FileDown', 'ListMinus', 'ListMusic', 'ListPlus', 'MoreVertical', 'Info', 'Lightbulb', 'Plus', 'RotateCcw', 'ScanBarcode', 'Search', 'SlidersHorizontal', 'Star', 'UserCheck', 'UserPlus', 'UserRound'];

export default defineConfig({
  // Must match BASE_PATH in src/config/site.ts.
  // Must match BASE_PATH in src/config/site.ts. HP_SUBDOMAIN=1 builds at '/' instead (hpSubdomain).
  base: '/loft/',
  // The shared snapshot is a symlink with no node_modules of its own.
  resolve: { dedupe: ['react', 'react-dom', 'lucide-react'] },
  plugins: [react(), securityMeta({ csp: CSP }), helpMd({ icons: HELP_ICON_NAMES }), licenseNotices({ appName: 'Loft' }), hpSubdomain(subdomain)],
  build: { outDir: 'dist' },
  server: { host: '0.0.0.0', port: 4181, fs: { allow: [appRoot, sharedRoot] } },
  preview: { host: '0.0.0.0', port: 4181 },
});
