import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { helpMd, licenseNotices, securityMeta } from '@hp/shared/vite';
import { hpSubdomain } from '../../scripts/cloudflare/subdomain.mjs';
import subdomain from './subdomain.json' with { type: 'json' };

/**
 * Content-Security-Policy for the built site. Allows only the app's own files.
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
  base: '/leaf/',
  resolve: { dedupe: ['react', 'react-dom', 'lucide-react'] },
  plugins: [
    react(),
    securityMeta({ csp: CSP }),
    helpMd({ icons: ['BookOpenCheck', 'Library', 'ClipboardList', 'FileUp', 'Share2', 'MoreVertical', 'Flag'] }),
    licenseNotices({ appName: 'Leaf' }),
    hpSubdomain(subdomain),
  ],
  build: { outDir: 'dist' },
  server: { host: '0.0.0.0', port: 4182, fs: { allow: [appRoot, sharedRoot] } },
  preview: { host: '0.0.0.0', port: 4182 },
});
