import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AI_INSTRUCTIONS_PROMPT,
  parseBankJson,
  serializeBankJson,
  slugifyFilename,
} from './bankJson.ts';
import { createStarterData } from './starter.ts';

test('serializeBankJson round-trips cleanly without flags', () => {
  const starter = createStarterData();
  const bank = starter.banks[0];
  bank.questions[0].flagged = true;
  const json = serializeBankJson(bank.name, bank.questions);
  assert.ok(!json.includes('"flagged"'));
  const parsed = parseBankJson(json);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.bankName, bank.name);
  assert.equal(parsed.questions.length, 6);
  assert.equal(parsed.skipped.length, 0);
  assert.equal(parsed.questions[0].flagged, false);
});

test('parseBankJson strips markdown fences and supports partial import', () => {
  const fenced = [
    'Here is your bank:',
    '```json',
    JSON.stringify({
      format: 'leaf-bank',
      version: 1,
      name: 'Civics',
      questions: [
        { prompt: 'Valid Q?', choices: ['Yes', 'No'], correct: [0], explanation: 'Because.' },
        { prompt: 'Missing answer?', choices: ['A', 'B'], correct: [] },
        { prompt: 'Select two', choices: ['A', 'B', 'C'], correct: ['A', 'C'] },
      ],
    }),
    '```',
  ].join('\n');

  const res = parseBankJson(fenced);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.bankName, 'Civics');
  assert.equal(res.questions.length, 2);
  assert.equal(res.questions[1].type, 'select-many');
  assert.deepEqual(res.questions[1].correctIndices, [0, 2]);
  assert.equal(res.skipped.length, 1);
  assert.equal(res.skipped[0].index, 2);
});

test('parseBankJson rejects invalid JSON and future versions', () => {
  assert.equal(parseBankJson('').ok, false);
  assert.equal(parseBankJson('not json').ok, false);
  assert.equal(parseBankJson(JSON.stringify({ version: 99, questions: [] })).ok, false);
});

test('AI prompt uses leaf-bank JSON format and slugifyFilename produces .json name', () => {
  assert.ok(AI_INSTRUCTIONS_PROMPT.includes('"format": "leaf-bank"'));
  assert.equal(slugifyFilename('Biology Ch. 4!'), 'biology-ch-4.json');
});
