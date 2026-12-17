import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DATA_STORE } from './data.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Wad pins a published @hp/shared snapshot that has the 0.14.0 features, and the lockfile agrees (#172, #175)', () => {
  const pkg = JSON.parse(read('../../package.json'));
  const pin: string = pkg.dependencies['@hp/shared'];
  const match = /^file:\.\.\/\.\.\/packages\/shared\/published\/(\d+)\.(\d+)\.(\d+)$/.exec(pin);
  assert.ok(match, `unexpected pin ${pin}`);
  const [, major, minor, patch] = match;
  const version = `${major}.${minor}.${patch}`;
  // 0.14.0 brought tab badges, the icon-only search and installName.
  assert.ok(Number(major) > 0 || Number(minor) >= 14, `pin ${version} is older than 0.14.0`);
  const lock = JSON.parse(read('../../package-lock.json'));
  assert.equal(lock.packages[''].dependencies['@hp/shared'], pin);
  assert.equal(lock.packages['node_modules/@hp/shared'].resolved, pin.slice('file:'.length));
  const snapshot = JSON.parse(read(`../../../../packages/shared/published/${version}/package.json`));
  assert.equal(snapshot.version, version);
});

test('the service worker cache name is versioned', () => {
  assert.match(read('../../public/sw.js'), /const SHELL_CACHE = `\$\{PREFIX\}-shell-v\d+`;/);
});

test('the database adds the achievements store, then the per-record stores, keeping the data store (#125, #266)', () => {
  const app = read('../../src/App.tsx');
  const calls = app.match(/openAppDatabase\(\{[^}]*\}\)/g) ?? [];
  assert.equal(calls.length, 1);
  assert.equal(calls[0], 'openAppDatabase({ appId: APP_ID, stores: ALL_STORES, version: DATABASE_VERSION })');
  // Version 3 adds the per-record stores (#266); the old data store stays listed for the one-time move.
  assert.match(app, /const ALL_STORES = \[DATA_STORE, \.\.\.LIST_STORES, STORES\.fields, ACHIEVEMENTS_STORE\];/);
  assert.equal(DATA_STORE, 'data');
  // The backup holds only the budget and plan, so achievements stay out of exports and imports.
  assert.match(app, /exportData: \(\) => \(\{ version: DATA_VERSION, data \}\)/);
});

test('the menu Install text uses the full name, and the data note is platform neutral (#160, #172)', () => {
  const app = read('../../src/App.tsx');
  assert.match(app, /installName=\{SITE\.fullName\}/);
  const note = /dataNote="([^"]+)"/.exec(app)?.[1] ?? '';
  assert.match(note, /Clearing app data erases them/);
  assert.doesNotMatch(note, /browser/i);
});

test('Help says nothing about the browser and explains the badge numbers (#172, #175)', () => {
  const help = read('../../HELP.md');
  assert.doesNotMatch(help, /browser/i);
  assert.match(help, /## Tips/);
  assert.match(help, /## Symbols and terms/);
  assert.match(help, /\*\*Badge numbers\*\*/);
  assert.match(help, /Clearing app data erases them/);
});

test('About no longer needs the shared version, and the tab bar gets badges for the three lists only (#175)', () => {
  const app = read('../../src/App.tsx');
  assert.doesNotMatch(app, /SHARED_VERSION/);
  assert.match(app, /<TabBar tabs=\{tabs\}/);
  assert.match(app, /key: 'plan', label: 'Plan', icon: TrendingUp \}/);
});
