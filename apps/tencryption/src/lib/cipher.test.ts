import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ALPHABET,
  INTRO_INPUT,
  INTRO_KEY,
  INTRO_OUTPUT,
  applyGuess,
  caesarDecrypt,
  caesarEncrypt,
  invertKey,
  isValidSubstitutionKey,
  letterCounts,
  lettersByFrequency,
  lettersOnly,
  normalize,
  substitutionDecrypt,
  substitutionEncrypt,
  vigenereDecrypt,
  vigenereEncrypt,
} from './cipher.ts';

test('HORSE POCKET through MQWKNJBRYKU comes out as TENCRYPTION, and back', () => {
  assert.equal(INTRO_INPUT, 'HORSE POCKET');
  assert.equal(INTRO_KEY, 'MQWKNJBRYKU');
  assert.equal(INTRO_OUTPUT, 'TENCRYPTION');
  const out = vigenereEncrypt(INTRO_INPUT, INTRO_KEY);
  assert.equal(out, 'TENCR YPTION');
  assert.equal(lettersOnly(out), INTRO_OUTPUT);
  assert.equal(vigenereDecrypt(out, INTRO_KEY), INTRO_INPUT);
  // Letter by letter: H+M=T, O+Q=E, R+W=N, S+K=C, E+N=R, P+J=Y, O+B=P, C+R=T, K+Y=I, E+K=O, T+U=N.
  const pairs = ['HMT', 'OQE', 'RWN', 'SKC', 'ENR', 'PJY', 'OBP', 'CRT', 'KYI', 'EKO', 'TUN'];
  pairs.forEach(([p, k, c]) => assert.equal(vigenereEncrypt(p, k), c));
});

test('Caesar shifts wrap around and decode back', () => {
  assert.equal(caesarEncrypt('XYZ ABC', 3), 'ABC DEF');
  assert.equal(caesarDecrypt('ABC DEF', 3), 'XYZ ABC');
  assert.equal(caesarEncrypt('HELLO, WORLD.', 13), 'URYYB, JBEYQ.');
  for (let s = 0; s < 26; s++) assert.equal(caesarDecrypt(caesarEncrypt('THE QUICK FOX', s), s), 'THE QUICK FOX');
  assert.equal(caesarEncrypt('ABC', -1), 'ZAB');
});

test('Vigenère skips non-letters without using up the key', () => {
  assert.equal(vigenereEncrypt('ATTACK AT DAWN', 'LEMON'), 'LXFOPV EF RNHR');
  assert.equal(vigenereDecrypt('LXFOPV EF RNHR', 'LEMON'), 'ATTACK AT DAWN');
  assert.equal(vigenereEncrypt('ABC', ''), 'ABC');
});

test('substitution keys encode, invert and decode', () => {
  const key = 'QWERTYUIOPASDFGHJKLZXCVBNM';
  assert.ok(isValidSubstitutionKey(key));
  assert.ok(!isValidSubstitutionKey('ABC'));
  assert.ok(!isValidSubstitutionKey('A'.repeat(26)));
  const c = substitutionEncrypt('MEET AT NOON.', key);
  assert.equal(c, 'DTTZ QZ FGGF.');
  assert.equal(substitutionDecrypt(c, key), 'MEET AT NOON.');
  assert.equal(invertKey(invertKey(key)), key);
  assert.equal(substitutionEncrypt(ALPHABET, invertKey(key)), invertKey(key));
});

test('partial guesses decode only what is known', () => {
  assert.deepEqual(applyGuess('AB C', { A: 'T' }), ['T', null, ' ', null]);
});

test('letter counts and frequency order', () => {
  const counts = letterCounts('BANANA');
  assert.equal(counts.A, 3);
  assert.equal(counts.N, 2);
  assert.equal(counts.Z, 0);
  assert.deepEqual(lettersByFrequency('BANANA'), ['A', 'N', 'B']);
  assert.equal(normalize("  hi there, it's 9 o'clock! "), "HI THERE, IT'S O'CLOCK!");
});
