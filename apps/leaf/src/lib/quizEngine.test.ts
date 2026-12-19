import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectAnswerOrderMode,
  prepareChoices,
  scoreBand,
  scoreQuestion,
} from './quizEngine.ts';
import type { Question } from './data.ts';

const baseQ: Question = {
  id: 'q1',
  type: 'multiple-choice',
  prompt: 'Test?',
  choices: ['One', 'Two', 'Three', 'Four'],
  correctIndices: [1],
  explanation: '',
  keepAnswerOrder: false,
  flagged: false,
};

test('detectAnswerOrderMode handles true/false, keepAnswerOrder, letter refs, and pinned phrases', () => {
  assert.equal(detectAnswerOrderMode(baseQ), 'shuffle');
  assert.equal(detectAnswerOrderMode({ ...baseQ, keepAnswerOrder: true }), 'keep-all');
  assert.equal(
    detectAnswerOrderMode({ ...baseQ, type: 'true-false', choices: ['True', 'False'], correctIndices: [0] }),
    'keep-all'
  );
  assert.equal(
    detectAnswerOrderMode({ ...baseQ, choices: ['X', 'Y', 'Both A and B', 'Neither'] }),
    'keep-all'
  );
  assert.equal(
    detectAnswerOrderMode({ ...baseQ, choices: ['Ice', 'Water', 'Vapor', 'All of the above'] }),
    'pin-end'
  );
  assert.equal(
    detectAnswerOrderMode({ ...baseQ, choices: ['Cat', 'Dog', 'None of these'] }),
    'pin-end'
  );
});

test('prepareChoices keeps pinned phrases at the end while shuffling others', () => {
  const q: Question = {
    ...baseQ,
    choices: ['Alpha', 'Beta', 'Gamma', 'All of the above'],
    correctIndices: [3],
  };
  const { choices, orderMode } = prepareChoices(q, () => 0);
  assert.equal(orderMode, 'pin-end');
  assert.equal(choices[3].text, 'All of the above');
  assert.equal(choices[3].isCorrect, true);
});

test('select-many scoring supports all-or-nothing and partial credit (checking every box earns 0)', () => {
  const sm: Question = {
    ...baseQ,
    type: 'select-many',
    choices: ['A', 'B', 'C', 'D'],
    correctIndices: [0, 2],
  };

  assert.equal(scoreQuestion(sm, [0, 2], 'all-or-nothing').points, 1);
  assert.equal(scoreQuestion(sm, [0], 'all-or-nothing').points, 0);

  // Partial credit: 1 of 2 right, 0 wrong => 0.5
  assert.equal(scoreQuestion(sm, [0], 'partial').points, 0.5);
  // 1 right, 1 wrong => (1 - 1) * 0.5 = 0
  assert.equal(scoreQuestion(sm, [0, 1], 'partial').points, 0);
  // Checking all 4 boxes => 0
  assert.equal(scoreQuestion(sm, [0, 1, 2, 3], 'partial').points, 0);

  // Even when 3 of 4 are correct, checking every box earns 0
  const sm3: Question = { ...sm, correctIndices: [0, 1, 2] };
  assert.equal(scoreQuestion(sm3, [0, 1, 2, 3], 'partial').points, 0);
  assert.equal(scoreQuestion(sm3, [0, 1, 2], 'partial').points, 1);
});

test('scoreBand uses green 80+, amber 60-79, red under 60', () => {
  assert.equal(scoreBand(100), 'good');
  assert.equal(scoreBand(80), 'good');
  assert.equal(scoreBand(79), 'mid');
  assert.equal(scoreBand(60), 'mid');
  assert.equal(scoreBand(59), 'low');
  assert.equal(scoreBand(0), 'low');
});
