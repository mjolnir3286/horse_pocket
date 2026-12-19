import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { APP_ID, BASE_PATH } from '../config/site.ts';

const read = (rel: string) => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');

test('APP_ID, BASE_PATH, sw.js, and manifest stay in sync', () => {
  assert.equal(APP_ID, 'leaf');
  assert.equal(BASE_PATH, '/leaf/');
  const sw = read('public/sw.js');
  assert.ok(sw.includes("const PREFIX = 'leaf';"));
  const manifest = JSON.parse(read('public/manifest.webmanifest'));
  assert.equal(manifest.start_url, '/leaf/');
  assert.equal(manifest.scope, '/leaf/');
});

test('HELP.md mentions JSON, avoids upload wording, and does not mention achievements', () => {
  const help = read('HELP.md');
  assert.ok(/json/i.test(help));
  assert.ok(!/\bupload/i.test(help));
  assert.ok(!/\bachievement/i.test(help));
});
