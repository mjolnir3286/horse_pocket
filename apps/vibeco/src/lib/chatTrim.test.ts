import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chatDropCount } from './chatTrim.ts';
import { CHAT_LIMIT, postChat } from './engine.ts';
import { decodeSave, encodeSave } from './data.ts';
import { foundStudio, newGame } from './state.ts';

test('chat drops only messages fully above the top of the chat area, never the newest', () => {
  assert.equal(chatDropCount(100, [80, 100, 120, 140]), 2);
  assert.equal(chatDropCount(100, [101, 120]), 0);
  assert.equal(chatDropCount(100, [50, 60]), 1);
  assert.equal(chatDropCount(100, []), 0);
});

test('chat keeps at most 30 messages in memory', () => {
  const s = newGame(Date.now());
  for (let i = 0; i < 45; i++) postChat(s, 'You', 'm' + i);
  assert.equal(CHAT_LIMIT, 30);
  assert.equal(s.chat.length, 30);
  assert.equal(s.chat.at(-1)!.text, 'm44');
});

test('chat is not saved, and chat in an older save is ignored', () => {
  const s = newGame(Date.now());
  foundStudio(s, 'Test Labs', { shape: 0, frame: 0, glyph: 0, color: 0, back: 9 }, () => 0);
  postChat(s, 'You', 'hello');
  const loaded = decodeSave(encodeSave(s))!;
  assert.deepEqual(loaded.chat, []);
  assert.equal(loaded.studio?.name, 'Test Labs');
  // An older save that still carries chat loads fine.
  const old = { ...s, chat: [{ from: 'You', text: 'old line' }] };
  const json = JSON.stringify({ ...old, pipeline: 3 });
  let binary = '';
  for (const byte of new TextEncoder().encode(json)) binary += String.fromCharCode(byte);
  const body = btoa(binary);
  let h = 0x811c9dc5;
  for (const ch of 'vibeco:' + body) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193); }
  const blob = `VC1.${body}.${(h >>> 0).toString(16).padStart(8, '0')}`;
  const fromOld = decodeSave(blob);
  assert.ok(fromOld);
  assert.deepEqual(fromOld.chat, []);
});
