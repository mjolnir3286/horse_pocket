import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EMPTY_DATA, continueTarget, sanitizeData } from './data.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the app opens on the start screen with Continue, Challenge, Creative, Creations and Options', () => {
  const app = read('../App.tsx');
  const start = read('../components/StartScreen.tsx');
  assert.match(app, /useState<'start' \| 'play'>\('start'\)/);
  for (const label of ['Continue', 'Challenge', 'Creative', 'Creations', 'Options']) assert.ok(start.includes('>' + label + '<'), label);
  assert.match(start, /continueTo !== null &&/);
  assert.match(start, /prefers-reduced-motion/);
  assert.match(start, /visibilitychange/);
});

test('Continue shows only while there are balloons, and goes back to the last mode in play', () => {
  assert.equal(continueTarget('creative', 0, 0), null);
  assert.equal(continueTarget('challenge', 0, 0), null);
  assert.equal(continueTarget('creative', 2, 0), 'creative');
  assert.equal(continueTarget('challenge', 0, 3), 'challenge');
  assert.equal(continueTarget('challenge', 2, 3), 'challenge');
  assert.equal(continueTarget('creative', 2, 3), 'creative');
  assert.equal(continueTarget('challenge', 2, 0), 'creative');
  assert.equal(continueTarget('creative', 0, 3), 'challenge');
});

test('Back returns to the start screen from play, and play has a Back button', () => {
  const app = read('../App.tsx');
  assert.match(app, /useBackToClose\(!onStart/);
  assert.match(app, /aria-label="Back to start screen"/);
});

test('Options has separate Music and Sound effects switches, and toggling shows no toast', () => {
  const options = read('../components/OptionsSheet.tsx');
  assert.match(options, /label="Music"/);
  assert.match(options, /label="Sound effects"/);
  assert.equal((options.match(/role="switch"/g) ?? []).length, 1);
  assert.match(options, /dismissStyle="x"/);
  assert.match(options, />Backup</);
  assert.match(options, /Reset app data/);
  const app = read('../App.tsx');
  assert.match(app, /onMusicChange=\{\(on\) => updateData\(\(d\) => \(\{ \.\.\.d, music: on \}\)\)\}/);
  assert.match(app, /onSoundChange=\{\(on\) => updateData\(\(d\) => \(\{ \.\.\.d, sound: on \}\)\)\}/);
  assert.doesNotMatch(app, /showToast\([^)]*(Music|Sound)/);
});

test('Music and Sound effects default on, carry over older saves, and keep their choice', () => {
  assert.equal(EMPTY_DATA.music, true);
  assert.equal(EMPTY_DATA.sound, true);
  const old = sanitizeData({ mode: 'creative' })!;
  assert.equal(old.music, true);
  assert.equal(old.sound, true);
  const off = sanitizeData({ mode: 'creative', music: false, sound: false })!;
  assert.equal(off.music, false);
  assert.equal(off.sound, false);
  assert.equal(sanitizeData({ music: 'no' })!.music, true);
});

test('floating balloons on the start screen can be tapped to pop, with the pop sound, and buttons keep their taps', () => {
  const start = read('../components/StartScreen.tsx');
  assert.match(start, /addEventListener\('pointerdown', onPointerDown\)/);
  assert.match(start, /hitFloater\(floaters/);
  assert.match(start, /respawnFloater\(b, t, height/);
  assert.match(start, /sfx\.play\('pop'\)/);
  assert.match(start, /closest\('button, a, input/);
  assert.match(start, /bursts\.push\(makeBurst/);
});
