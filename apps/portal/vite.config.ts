import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';


/**
 * Security policy for the built site. GitHub Pages can't send custom headers, so this is a
 * <meta> CSP plus a referrer policy, added at build time only (the dev server's hot reload
 * needs inline scripts). Static portal: everything is served from this site.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "font-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');
const REFERRER = 'same-origin';

const securityMeta = (): Plugin => ({
  name: 'horse-pocket-security-meta',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
    { tag: 'meta', attrs: { name: 'referrer', content: REFERRER }, injectTo: 'head-prepend' },
  ],
});


const appRoot = fileURLToPath(new URL('.', import.meta.url));
const sharedRoot = fileURLToPath(new URL('../../packages/shared', import.meta.url));
// The Portal reads each app's portal.json and favicon.svg from apps/* (#341).
const appsRoot = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig({
  base: '/',
  plugins: [securityMeta()],
  build: {
    outDir: 'dist',
    // Keep each app's favicon.svg a separate hashed file instead of an inlined data URL (#341).
    assetsInlineLimit: (file) => (file.endsWith('.svg') ? false : undefined),
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        privacy: fileURLToPath(new URL('privacy/index.html', import.meta.url)),
        terms: fileURLToPath(new URL('terms/index.html', import.meta.url)),
        data: fileURLToPath(new URL('data/index.html', import.meta.url)),
        faq: fileURLToPath(new URL('faq/index.html', import.meta.url)),
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 4173,
    fs: {
      allow: [appRoot, sharedRoot, appsRoot],
    },
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
  },
});
