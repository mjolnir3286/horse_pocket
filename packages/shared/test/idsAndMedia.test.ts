import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { localDayKey, newId } from '../src/core/ids.ts';
import { listHasInput, mediaBlockedNote } from '../src/web/mediaAccess.ts';

test('newId and localDayKey', () => {
  assert.notEqual(newId(), newId());
  assert.equal(localDayKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

test('media inputs and the blocked note', () => {
  assert.ok(listHasInput([{ kind: 'audioinput' }], 'audioinput'));
  assert.ok(!listHasInput([{ kind: 'videoinput' }], 'audioinput'));
  assert.equal(mediaBlockedNote('Microphone', 'Bleat'), 'Microphone access is off. Allow it for Bleat in your settings, then try again.');
});

test('form field styles are namespaced, so apps with their own .input keep it', () => {
  const css = readFileSync(new URL('../src/styles/chrome.css', import.meta.url), 'utf8');
  for (const c of ['hp-field', 'hp-field-label', 'hp-input', 'hp-form-error', 'hp-form-actions']) assert.match(css, new RegExp('\\.' + c + ' \\{'));
  assert.doesNotMatch(css, /^\.input \{/m);
});
