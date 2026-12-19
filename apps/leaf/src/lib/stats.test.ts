import assert from 'node:assert/strict';
import test from 'node:test';
import { recordSessionStats, sanitizeData } from './data.ts';
import { drawMostMissedQuestionIds } from './quizEngine.ts';

const banks = [
  {
    id: 'b1',
    name: 'Bio',
    questions: [
      { id: 'q1', prompt: 'One?', choices: ['A', 'B'], correctIndices: [0] },
      { id: 'q2', prompt: 'Two?', choices: ['A', 'B'], correctIndices: [1] },
      { id: 'q3', prompt: 'Three?', choices: ['A', 'B'], correctIndices: [0] },
    ],
  },
];

test('sanitizeData defaults questionStats to {} for older stored data and backups', () => {
  const clean = sanitizeData({ banks, quizzes: [], results: [], starterSeeded: true });
  assert.ok(clean);
  assert.deepEqual(clean.questionStats, {});
});

test('sanitizeData keeps valid questionStats and drops unknown ids, bad values, and unsafe keys', () => {
  const raw = JSON.parse(
    JSON.stringify({
      banks,
      quizzes: [{ id: 'qz', name: 'MM', bankIds: ['b1'], selectionMode: 'most-missed', questionIds: ['q1'], questionCount: 3 }],
      questionStats: {
        q1: { attempts: 4, misses: 2, lastMissedAt: '2026-12-18T10:00:00.000Z', extra: 'x' },
        q2: { attempts: 1, misses: 5 },
        q3: { attempts: 'nope', misses: 1 },
        gone: { attempts: 3, misses: 3 },
      },
    })
  );
  raw.questionStats['__proto__x'] = { attempts: 1, misses: 1 };
  const clean = sanitizeData(raw);
  assert.ok(clean);
  assert.deepEqual(clean.questionStats, {
    q1: { attempts: 4, misses: 2, lastMissedAt: '2026-12-18T10:00:00.000Z' },
    q2: { attempts: 1, misses: 1 },
  });
  assert.equal(clean.quizzes[0].selectionMode, 'most-missed');

  const polluted = JSON.parse('{"banks":[],"questionStats":{"__proto__":{"attempts":1}}}');
  const safe = sanitizeData(polluted);
  assert.ok(safe);
  assert.deepEqual(safe.questionStats, {});
});

test('recordSessionStats counts attempts for every session question and misses with a timestamp', () => {
  const first = recordSessionStats({}, ['q1', 'q2', 'q3'], ['q2'], '2026-12-19T10:00:00.000Z');
  assert.deepEqual(first, {
    q1: { attempts: 1, misses: 0 },
    q2: { attempts: 1, misses: 1, lastMissedAt: '2026-12-19T10:00:00.000Z' },
    q3: { attempts: 1, misses: 0 },
  });
  const second = recordSessionStats(first, ['q2', 'zz'], [], '2026-12-19T11:00:00.000Z', new Set(['q1', 'q2', 'q3']));
  assert.deepEqual(second.q2, { attempts: 2, misses: 1, lastMissedAt: '2026-12-19T10:00:00.000Z' });
  assert.equal(second.zz, undefined);
  assert.equal(first.q2.attempts, 1);
});

test('drawMostMissedQuestionIds ranks by misses, then miss rate, then most recent miss', () => {
  const stats = {
    a: { attempts: 10, misses: 3, lastMissedAt: '2026-12-10T00:00:00.000Z' },
    b: { attempts: 4, misses: 3, lastMissedAt: '2026-12-01T00:00:00.000Z' },
    c: { attempts: 4, misses: 3, lastMissedAt: '2026-12-15T00:00:00.000Z' },
    d: { attempts: 9, misses: 5, lastMissedAt: '2026-12-02T00:00:00.000Z' },
    e: { attempts: 6, misses: 0 },
  };
  assert.deepEqual(drawMostMissedQuestionIds(['a', 'b', 'c', 'd', 'e', 'f'], stats, 10), ['d', 'c', 'b', 'a']);
  assert.deepEqual(drawMostMissedQuestionIds(['a', 'b', 'c', 'd', 'e'], stats, 2), ['d', 'c']);
});

test('drawMostMissedQuestionIds returns nothing when no question was missed, and respects bank filtering', () => {
  const stats = {
    a: { attempts: 3, misses: 0 },
    b: { attempts: 3, misses: 2 },
  };
  assert.deepEqual(drawMostMissedQuestionIds(['a', 'c'], stats, 5), []);
  assert.deepEqual(drawMostMissedQuestionIds([], stats, 5), []);
  // Bank filtering happens by passing only the selected banks' question ids.
  assert.deepEqual(drawMostMissedQuestionIds(['a'], stats, 5), []);
  assert.deepEqual(drawMostMissedQuestionIds(['a', 'b'], stats, 5), ['b']);
  assert.deepEqual(drawMostMissedQuestionIds(['a', 'b'], stats, 0), []);
});
