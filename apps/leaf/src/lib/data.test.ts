import assert from 'node:assert/strict';
import test from 'node:test';
import { sanitizeData, resolveQuizQuestions } from './data.ts';
import { createStarterData } from './starter.ts';

test('starter bank has 6 valid questions covering all three types and a starter quiz', () => {
  const starter = createStarterData('2026-12-19T12:00:00.000Z');
  assert.equal(starter.banks.length, 1);
  assert.equal(starter.banks[0].questions.length, 6);
  const types = new Set(starter.banks[0].questions.map((q) => q.type));
  assert.ok(types.has('multiple-choice'));
  assert.ok(types.has('true-false'));
  assert.ok(types.has('select-many'));
  assert.equal(starter.quizzes.length, 1);
  assert.equal(resolveQuizQuestions(starter.quizzes[0], starter.banks).length, 6);
  assert.equal(starter.starterSeeded, true);
});

test('sanitizeData rebuilds known fields and rejects prototype pollution keys', () => {
  const starter = createStarterData('2026-12-19T12:00:00.000Z');
  const clean = sanitizeData(starter);
  assert.ok(clean);
  assert.equal(clean.banks.length, 1);
  assert.equal(clean.banks[0].questions.length, 6);
  assert.equal(clean.quizzes.length, 1);

  const polluted = JSON.parse('{"__proto__":{"polluted":true},"banks":[]}');
  assert.equal(sanitizeData(polluted), null);
  assert.equal(sanitizeData({ unrelated: 123 }), null);
});

test('sanitizeData drops broken questions and stale quiz questionIds', () => {
  const raw = {
    banks: [
      {
        id: 'b1',
        name: 'Bio',
        questions: [
          { id: 'q1', prompt: 'Good?', choices: ['A', 'B'], correctIndices: [0] },
          { id: 'q2', prompt: '', choices: ['A', 'B'], correctIndices: [0] },
          { id: 'q3', prompt: 'Bad idx?', choices: ['A', 'B'], correctIndices: [5] },
        ],
      },
    ],
    quizzes: [
      { id: 'qz1', name: 'Test', bankIds: ['b1', 'missing'], questionIds: ['q1', 'q2', 'q99'], questionCount: 5 },
    ],
    results: [],
    starterSeeded: true,
  };
  const clean = sanitizeData(raw);
  assert.ok(clean);
  assert.equal(clean.banks[0].questions.length, 1);
  assert.deepEqual(clean.quizzes[0].bankIds, ['b1']);
  assert.deepEqual(clean.quizzes[0].questionIds, ['q1']);
});
