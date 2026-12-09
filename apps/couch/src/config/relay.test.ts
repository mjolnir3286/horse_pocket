import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { RELAY_URL } from './relay.ts';

const HOST = 'relay.horsepocket.com';
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the relay is on relay.horsepocket.com by default', () => {
  assert.equal(RELAY_URL, `https://${HOST}`);
});

test('the CSP allows the relay host, and not the old workers.dev one', () => {
  const vite = read('../../vite.config.ts');
  assert.match(vite, new RegExp(`connect-src [^"]*https://${HOST.replace(/\./g, '\\.')}`));
  assert.ok(!vite.includes('workers.dev'));
});

test('the service worker caches the relay host, and not the old workers.dev one', () => {
  const sw = read('../../public/sw.js');
  assert.match(sw, new RegExp(`RELAY_HOST = '${HOST.replace(/\./g, '\\.')}'`));
  assert.ok(!sw.includes('workers.dev'));
});
