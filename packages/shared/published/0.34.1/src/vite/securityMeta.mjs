/**
 * Vite plugin that adds a Content-Security-Policy and a referrer policy to the built HTML.
 * GitHub Pages can't send headers, so the policy goes in <meta> tags. Build only: the dev
 * server's hot reload needs inline scripts. Each app passes its own allowed-host list.
 *
 * Kept as plain .mjs so Node can load it from node_modules when it reads vite.config.ts.
 */
export function securityMeta({ csp, referrer = 'same-origin' }) {
  const policy = Array.isArray(csp) ? csp.join('; ') : csp;
  return {
    name: 'horse-pocket-security-meta',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' },
      { tag: 'meta', attrs: { name: 'referrer', content: referrer }, injectTo: 'head-prepend' },
    ],
  };
}
