import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Chunker, loudnessShape } from './chunker.ts';
import { appendText, toWords, trimRepeat, wordsToText } from './transcript.ts';
import { SAMPLE_RATE, SPEECH, UNCLEAR_MARKER, VAD_FRAME } from '../config/speech.ts';

const frame = () => new Float32Array(VAD_FRAME);
const run = (c: Chunker, seconds: number, prob: number) => {
  const out = [];
  for (let i = 0; i < Math.round((seconds * SAMPLE_RATE) / VAD_FRAME); i++) {
    const chunk = c.push(frame(), prob);
    if (chunk) out.push(chunk);
  }
  return out;
};

test('silence makes no chunks', () => {
  const c = new Chunker();
  assert.equal(run(c, 10, 0.01).length, 0);
  assert.equal(c.flush(), null);
});

test('a pause after a few seconds of speech ends the chunk', () => {
  const c = new Chunker();
  assert.equal(run(c, 4, 0.9).length, 0);
  const chunks = run(c, 1, 0.05);
  assert.equal(chunks.length, 1);
  assert.equal(chunks[0].overlapped, false);
  assert.ok(chunks[0].audio.length / SAMPLE_RATE >= 4);
});

test('long speech is cut at the max length, and the next chunk repeats the overlap', () => {
  const c = new Chunker();
  const chunks = run(c, SPEECH.maxChunkSeconds * 2 + 1, 0.9);
  assert.equal(chunks.length, 2);
  assert.equal(chunks[0].overlapped, false);
  assert.equal(chunks[1].overlapped, true);
  const rest = c.flush();
  assert.ok(rest && rest.overlapped);
});

test('words, the unclear marker, and non-speech notes', () => {
  const words = toWords([
    { text: ' Buy', prob: 0.9 },
    { text: ' oat', prob: 0.8 },
    { text: 'milk', prob: 0.7 },
    { text: ' zz', prob: 0.05 },
    { text: 'q', prob: 0.1 },
    { text: ' fl', prob: 0.1 },
    { text: ' today.', prob: 0.95 },
  ]);
  assert.deepEqual(words.map((w) => w.text), ['Buy', 'oatmilk', 'zzq', 'fl', 'today.']);
  assert.equal(wordsToText(words), `Buy oatmilk ${UNCLEAR_MARKER} today.`);
  assert.equal(wordsToText(toWords([{ text: ' [BLANK_AUDIO]', prob: 0.9 }])), '');
});

test('repeated words from the overlap are trimmed', () => {
  assert.equal(trimRepeat('we should meet on', 'meet on Friday at noon'), 'Friday at noon');
  assert.equal(trimRepeat('see you then.', 'Then we go'), 'we go');
  assert.equal(trimRepeat('nothing alike', 'brand new words'), 'brand new words');
  assert.equal(appendText('', ' Hello '), 'Hello');
  assert.equal(appendText('Hi', 'there'), 'Hi there');
  assert.equal(appendText('Hi\n', 'there'), 'Hi\nthere');
});

test('loudness shape is scaled to the loudest section', () => {
  const s = new Float32Array(1000);
  s.fill(0.5, 500);
  const shape = loudnessShape(s, 4);
  assert.deepEqual(shape, [0, 0, 1, 1]);
});

test('appendText keeps one marker for unclear words across chunks', () => {
  assert.equal(appendText('so <unclear>', '<unclear> can'), 'so <unclear> can');
  assert.equal(appendText('so <unclear>', '<unclear>'), 'so <unclear>');
  assert.equal(appendText('so', '<unclear> can'), 'so <unclear> can');
});
