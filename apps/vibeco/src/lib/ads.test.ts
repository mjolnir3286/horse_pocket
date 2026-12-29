import assert from 'node:assert/strict';
import test from 'node:test';
import { ADS, LINK_WINDOW_MS, pressAdBait, tapAdLink, tickAdLink } from './ads.ts';
import { acceptBuyout } from './actions.ts';
import { decodeSave, encodeSave } from './data.ts';
import { dayKey } from './economy.ts';
import { newGame } from './state.ts';

function checksum(text: string): string {
  let h = 0x811c9dc5;
  const salted = 'vibeco:' + text;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

test('ad link roll, cooldown, and once-per-day rule', () => {
  const s = newGame(Date.now());
  const now = Date.now();
  const miss = tickAdLink(s, 0, LINK_WINDOW_MS, now, true, () => 0.5);
  assert.equal(miss.ad, null);
  assert.equal(s.adCooldownUntil, 0);

  const rolls = [0, 0, 0];
  let i = 0;
  const hit = tickAdLink(s, 0, LINK_WINDOW_MS, now, true, () => rolls[i++] ?? 0);
  assert.equal(hit.ad, 0);
  assert.ok(s.adCooldownUntil >= now + 60 * 60_000);
  assert.ok(s.adCooldownUntil <= now + 4 * 60 * 60_000);

  const blocked = tickAdLink(s, 0, LINK_WINDOW_MS, now + 1000, true, () => 0);
  assert.equal(blocked.ad, null);

  const later = s.adCooldownUntil + 1;
  tapAdLink(s, later);
  assert.equal(s.stars, 1);
  assert.equal(s.adTappedDay, dayKey(later));
  const sameDay = tickAdLink(s, 0, LINK_WINDOW_MS, later, true, () => 0);
  assert.equal(sameDay.ad, null);

  const skipped = tickAdLink(s, 0, LINK_WINDOW_MS, later, false, () => 0);
  assert.equal(skipped.ad, null);
  assert.equal(skipped.acc, 0);
});

test('closing an ad does not find Phished!, bait does', () => {
  const s = newGame(Date.now());
  assert.equal(s.eggs.found.includes('phished'), false);
  pressAdBait(s);
  assert.equal(s.eggs.found.includes('phished'), true);
  assert.equal(ADS.length, 5);
});

test('ad cooldown and tapped day survive a buyout and default on an older save', () => {
  const s = newGame(Date.now());
  s.adCooldownUntil = 12345;
  s.adTappedDay = '2026-12-28';
  s.inbox.offer = { stars: 3, arrivedAt: Date.now() };
  assert.equal(acceptBuyout(s, Date.now()), true);
  assert.equal(s.adCooldownUntil, 12345);
  assert.equal(s.adTappedDay, '2026-12-28');

  const blob = encodeSave(newGame(Date.now()));
  const raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(blob.split('.')[1]!), (c) => c.charCodeAt(0))));
  delete raw.adCooldownUntil;
  delete raw.adTappedDay;
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(raw))) binary += String.fromCharCode(byte);
  const body = btoa(binary);
  const loaded = decodeSave(`VC2.${body}.${checksum(body)}`);
  assert.ok(loaded);
  assert.equal(loaded.adCooldownUntil, 0);
  assert.equal(loaded.adTappedDay, '');
});

test('ad links award only one Star per day and award again the next day', () => {
  const now = new Date(2026, 11, 28, 10).getTime();
  const s = newGame(now);
  tapAdLink(s, now);
  tapAdLink(s, now);
  tapAdLink(s, new Date(2026, 11, 28, 23, 59).getTime());
  assert.equal(s.stars, 1);
  assert.equal(s.lifetime.starsEarned, 1);
  assert.equal(s.adTappedDay, dayKey(now));

  const next = new Date(2026, 11, 29, 0, 1).getTime();
  tapAdLink(s, next);
  tapAdLink(s, next);
  assert.equal(s.stars, 2);
  assert.equal(s.lifetime.starsEarned, 2);
  assert.equal(s.adTappedDay, dayKey(next));
});
