import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DATA_STORE } from './data.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Wad pins the @hp/shared 0.13.0 snapshot, and the lockfile agrees (#56)', () => {
  const pin = 'file:../../packages/shared/published/0.13.0';
  const pkg = JSON.parse(read('../../package.json'));
  assert.equal(pkg.dependencies['@hp/shared'], pin);
  const lock = JSON.parse(read('../../package-lock.json'));
  assert.equal(lock.packages[''].dependencies['@hp/shared'], pin);
  assert.equal(lock.packages['node_modules/@hp/shared'].resolved, '../../packages/shared/published/0.13.0');
  const snapshot = JSON.parse(read('../../../../packages/shared/published/0.13.0/package.json'));
  assert.equal(snapshot.version, '0.13.0');
});

test('achievements stay off: the database opens with only the data store, at the default version (#127)', () => {
  const app = read('../../src/App.tsx');
  const calls = app.match(/openAppDatabase\(\{[^}]*\}\)/g) ?? [];
  assert.equal(calls.length, 1);
  assert.equal(calls[0], 'openAppDatabase({ appId: APP_ID, stores: [DATA_STORE] })');
  assert.equal(DATA_STORE, 'data');
  assert.doesNotMatch(app, /achievement/i);
});
