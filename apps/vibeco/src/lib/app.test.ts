import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the app id, base path, service worker, manifest and tile agree', () => {
  const appId = /export const APP_ID = '([a-z0-9-]+)';/.exec(read('../config/site.ts'))?.[1];
  const base = /export const BASE_PATH = '([^']+)';/.exec(read('../config/site.ts'))?.[1];
  assert.equal(appId, 'vibeco');
  assert.equal(base, '/vibeco/');
  assert.ok(read('../../vite.config.ts').includes("base: '" + base + "'"));
  assert.ok(read('../../public/sw.js').includes("const PREFIX = '" + appId + "';"));
  const manifest = JSON.parse(read('../../public/manifest.webmanifest'));
  assert.equal(manifest.start_url, base);
  assert.equal(manifest.name, 'VibeCo Dev from Horse Pocket');
  for (const icon of manifest.icons) assert.ok(existsSync(new URL('../../public/' + icon.src.slice(base!.length), import.meta.url)), icon.src);
  const portal = JSON.parse(read('../../portal.json'));
  assert.equal(portal.id, appId);
  assert.equal(portal.path, 'https://vibeco.horsepocket.com/');
});

test('the CSP is offline: no outside hosts', () => {
  const csp = /const CSP = \[([\s\S]*?)\];/.exec(read('../../vite.config.ts'))?.[1] ?? '';
  assert.ok(csp.includes(`"connect-src 'self'",`));
  assert.doesNotMatch(csp, /https?:|\*/);
});

test('Help stays short and never mentions achievements', () => {
  const help = read('../../HELP.md');
  assert.doesNotMatch(help, /achievement|easter|upload/i);
  assert.ok(help.split('\n').length < 30);
});

test('the title screen holds still with reduced motion', () => {
  const css = read('../styles/app.css');
  assert.match(css, /prefers-reduced-motion: reduce\)[\s\S]*\.vc-rain pre, \.vc-leds i \{ animation: none; \}/);
});
