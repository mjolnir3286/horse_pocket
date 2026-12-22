import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

// App config checks, like the ones in the apps (Wad's sharedAdoption.test.ts, Turn's app.test.ts).
// After copying the template, the placeholder 'my-app' values below change with the app.
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the app pins @hp/shared 0.15.0 or later, and the lockfile agrees', () => {
  const pin: string = JSON.parse(read('../../package.json')).dependencies['@hp/shared'];
  const match = /^file:\.\.\/\.\.\/packages\/shared\/published\/(\d+)\.(\d+)\.(\d+)$/.exec(pin);
  assert.ok(match, `unexpected pin ${pin}`);
  assert.ok(Number(match[1]) > 0 || Number(match[2]) >= 15, `pin ${pin} is older than 0.15.0`);
  const lock = JSON.parse(read('../../package-lock.json'));
  assert.equal(lock.packages[''].dependencies['@hp/shared'], pin);
  assert.equal(lock.packages['node_modules/@hp/shared'].resolved, pin.slice('file:'.length));
});

test('the app id, base path, service worker, and manifest agree', () => {
  const appId = /export const APP_ID = '([a-z0-9-]+)';/.exec(read('../config/site.ts'))?.[1];
  const base = /export const BASE_PATH = '([^']+)';/.exec(read('../config/site.ts'))?.[1];
  assert.ok(appId && base, 'APP_ID and BASE_PATH');
  assert.equal(base, `/${appId}/`);
  assert.ok(read('../../vite.config.ts').includes(`base: '${base}'`));
  const sw = read('../../public/sw.js');
  assert.ok(sw.includes(`const PREFIX = '${appId}';`));
  assert.match(sw, /const SHELL_CACHE = `\$\{PREFIX\}-shell-v\d+`;/);
  const manifest = JSON.parse(read('../../public/manifest.webmanifest'));
  assert.equal(manifest.start_url, base);
  assert.equal(manifest.scope, base);
  assert.match(manifest.name, / from Horse Pocket$/);
  for (const icon of manifest.icons) {
    assert.ok(icon.src.startsWith(base), icon.src);
    assert.ok(existsSync(new URL(`../../public/${icon.src.slice(base.length)}`, import.meta.url)), icon.src);
  }
});

test('the CSP allows no outside hosts unless the app adds them', () => {
  const csp = /const CSP = \[([\s\S]*?)\];/.exec(read('../../vite.config.ts'))?.[1] ?? '';
  assert.ok(csp.includes("default-src 'self'"));
  assert.doesNotMatch(csp, /https?:|\*/);
});

test('the menu uses the full install name and shared data wording (#160, #240)', () => {
  const app = read('../App.tsx');
  assert.match(app, /installName=\{SITE\.fullName\}/);
  assert.doesNotMatch(app, /dataNote=/);
});

test('deleting a person asks first with the shared ConfirmSheet, not an Undo toast (Kale, 2026-12-21)', () => {
  const app = read('../App.tsx');
  assert.match(app, /<ConfirmSheet[\s\S]*onConfirm=\{confirmDeletePerson\}/);
  assert.match(app, /onDelete=\{\(\) => askDelete\(person\)\}/);
  assert.match(app, /onDelete=\{form\.mode === 'edit' \? \(\) => askDelete\(form\.initial\)/);
});
