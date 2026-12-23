import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

function sourceFiles(dir: string): string[] {
  return readdirSync(new URL(dir, import.meta.url), { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? sourceFiles(`${dir}${entry.name}/`) : /\.tsx?$/.test(entry.name) && !entry.name.includes('.test.') ? [`${dir}${entry.name}`] : [],
  );
}

test('Turn pins @hp/shared 0.15.0 or later (the fair pick), and the lockfile agrees', () => {
  const pin: string = JSON.parse(read('../../package.json')).dependencies['@hp/shared'];
  const match = /^file:\.\.\/\.\.\/packages\/shared\/published\/(\d+)\.(\d+)\.\d+$/.exec(pin);
  assert.ok(match, pin);
  assert.ok(Number(match[1]) > 0 || Number(match[2]) >= 15, pin);
  const lock = JSON.parse(read('../../package-lock.json'));
  assert.equal(lock.packages[''].dependencies['@hp/shared'], pin);
});

test('the app id, base path, service worker, and manifest agree', () => {
  const site = read('../config/site.ts');
  assert.match(site, /export const APP_ID = 'turn';/);
  assert.match(site, /export const BASE_PATH = '\/turn\/';/);
  assert.match(read('../../vite.config.ts'), /base: '\/turn\/'/);
  const sw = read('../../public/sw.js');
  assert.match(sw, /const PREFIX = 'turn';/);
  assert.match(sw, /const SHELL_CACHE = `\$\{PREFIX\}-shell-v\d+`;/);
  const manifest = JSON.parse(read('../../public/manifest.webmanifest'));
  assert.equal(manifest.start_url, '/turn/');
  assert.equal(manifest.scope, '/turn/');
  for (const icon of manifest.icons) assert.ok(icon.src.startsWith('/turn/'), icon.src);
});

test('the CSP allows no outside hosts', () => {
  const csp = /const CSP = \[([\s\S]*?)\];/.exec(read('../../vite.config.ts'))?.[1] ?? '';
  assert.ok(csp.includes("default-src 'self'"));
  assert.doesNotMatch(csp, /https?:|\*/);
});

test('results never use Math.random', () => {
  for (const file of sourceFiles('../')) assert.doesNotMatch(read(file), /Math\.random/, file);
});

test('the menu uses the full install name and shared data wording (#160, #240)', () => {
  const app = read('../App.tsx');
  assert.match(app, /installName=\{SITE\.fullName\}/);
  assert.doesNotMatch(app, /dataNote=/);
});

test('Turn uses shared full-screen views and the Spinner Edit pencil beside Spin (#404)', () => {
  const roll = read('../../src/components/RollCard.tsx');
  assert.match(roll, /<FullScreenView/);
  assert.doesNotMatch(roll, /← Back|>\s*Back\s*</);
  const spinner = read('../../src/components/SpinnerView.tsx');
  assert.match(spinner, /aria-label="Edit spinner"/);
  assert.doesNotMatch(spinner, /view-head/);
  const edit = read('../../src/components/EditListSheet.tsx');
  assert.match(edit, /<FullScreenView/);
  assert.match(edit, /<select/);
  assert.match(edit, /footer=/);
  assert.match(edit, /aria-label="Clear entries"/);
  assert.doesNotMatch(edit, /ModalSheet/);
  assert.match(read('../../package.json'), /published\/0\.33\.1/);
});
