import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { intervalFieldText, intervalFromField, typedInterval } from './events.ts';

test('the Every field starts empty (placeholder 1) for a new event or interval 1, and shows a larger interval', () => {
  assert.equal(intervalFieldText(1), '');
  assert.equal(intervalFieldText(2), '2');
  assert.equal(intervalFieldText(14), '14');
});

test('the Every field can be backspaced to empty and takes a typed number', () => {
  // Editing an event that repeats every 12: backspace twice leaves it empty, not back at 1.
  let text = intervalFieldText(12);
  text = typedInterval(text.slice(0, -1));
  assert.equal(text, '1');
  text = typedInterval(text.slice(0, -1));
  assert.equal(text, '');
  // Typing into the empty field gives just what was typed.
  text = typedInterval(text + '3');
  assert.equal(text, '3');
  assert.equal(intervalFromField(text), 3);
});

test('the Every field keeps digits only and caps at 999 while typing', () => {
  assert.equal(typedInterval('2a'), '2');
  assert.equal(typedInterval('-4'), '4');
  assert.equal(typedInterval('05'), '5');
  assert.equal(typedInterval('0'), '0');
  assert.equal(typedInterval('5000'), '999');
  assert.equal(typedInterval(''), '');
});

test('the Every field saves 1 when left empty or 0, and the typed number otherwise', () => {
  assert.equal(intervalFromField(''), 1);
  assert.equal(intervalFromField('0'), 1);
  assert.equal(intervalFromField('7'), 7);
  assert.equal(intervalFromField('999'), 999);
});

test('the event form uses the Every field helpers and shows placeholder 1', () => {
  const form = readFileSync(new URL('../components/EventForm.tsx', import.meta.url), 'utf8');
  assert.match(form, /useState\(\(\) => intervalFieldText\(/);
  assert.match(form, /setIntervalText\(typedInterval\(e\.target\.value\)\)/);
  assert.match(form, /const interval = intervalFromField\(intervalText\);/);
  assert.match(form, /placeholder="1"/);
});
