import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AppData, Question, QuizResult } from './data.ts';
import { captureDeletedQuestion, captureDeletedResult, restoreDeletedQuestion, restoreDeletedResult } from './undo.ts';

const q = (id: string): Question => ({ id, type: 'single', prompt: id, choices: ['a', 'b'], correctIndices: [0], explanation: '', keepAnswerOrder: false, flagged: false });
const result = (id: string): QuizResult => ({ id, quizId: 'z', quizName: 'Z', mode: 'test', date: '2026-12-01', scorePercent: 50, earnedPoints: 1, totalQuestions: 2 } as unknown as QuizResult);

const data = (): AppData => ({
  banks: [{ id: 'b1', name: 'B', questions: [q('q1'), q('q2'), q('q3')], createdAt: 'c', updatedAt: 'u' }],
  quizzes: [{ id: 'z1', name: 'Z', bankIds: ['b1'], selectionMode: 'manual', questionCount: 3, questionIds: ['q1', 'q2', 'q3'], selectManyScoring: 'all-or-nothing', createdAt: 'c' } as unknown as AppData['quizzes'][number]],
  results: [result('r1'), result('r2')],
  starterSeeded: true,
  questionStats: { q2: { attempts: 3, misses: 1 } },
});

test('Undo puts a deleted question back in its bank, its quizzes, and its stats', () => {
  const before = data();
  const deleted = captureDeletedQuestion(before, 'b1', 'q2')!;
  const after: AppData = {
    ...before,
    banks: [{ ...before.banks[0], questions: [q('q1'), q('q3')], updatedAt: 'later' }],
    quizzes: [{ ...before.quizzes[0], questionIds: ['q1', 'q3'] }],
    questionStats: {},
  };
  assert.deepEqual(restoreDeletedQuestion(after, deleted), before);
  assert.deepEqual(restoreDeletedQuestion(before, deleted), before);
  assert.equal(captureDeletedQuestion(before, 'b1', 'nope'), null);
  const bankGone = { ...after, banks: [] };
  assert.equal(restoreDeletedQuestion(bankGone, deleted), bankGone);
});

test('Undo puts a deleted result back where it was', () => {
  const before = data();
  const deleted = captureDeletedResult(before, 'r1')!;
  assert.deepEqual(restoreDeletedResult({ ...before, results: [before.results[1]] }, deleted), before);
  assert.equal(captureDeletedResult(before, 'nope'), null);
});
