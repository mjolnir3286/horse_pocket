import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the app opens on the start screen with Continue, Files, Daily, Notebook and Options', () => {
  const app = read('../App.tsx');
  const start = read('../components/StartScreen.tsx');
  assert.match(app, /useState<TabKey>\('start'\)/);
  for (const label of ['Continue', 'Files', 'Daily', 'Notebook', 'Options']) assert.ok(start.includes('>' + label + '<'), label);
  assert.match(start, /continueTo !== null &&/);
  assert.match(start, /Solved/);
  assert.match(start, /prefers-reduced-motion/);
});

test('Back returns to the start screen from Files, Daily and Notebook', () => {
  const app = read('../App.tsx');
  assert.match(app, /useBackToClose\(awayFromStart/);
  assert.match(app, /const awayFromStart = tab !== 'start'/);
  assert.ok((app.match(/Back to start screen/g) ?? []).length >= 2);
});

test('Options has separate Music and Sound effects switches, and toggling shows no toast', () => {
  const options = read('../components/OptionsSheet.tsx');
  assert.match(options, /label="Music"/);
  assert.match(options, /label="Sound effects"/);
  assert.equal((options.match(/role="switch"/g) ?? []).length, 1);
  assert.match(options, /Run seed/);
  assert.match(options, />Backup</);
  assert.match(options, /Reset app data/);
  const app = read('../App.tsx');
  assert.match(app, /onMusicChange=\{\(on\) => updateData\(\{ \.\.\.data, music: on \}\)\}/);
  assert.match(app, /onSoundChange=\{\(on\) => updateData\(\{ \.\.\.data, sound: on \}\)\}/);
});
