import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AI_INSTRUCTIONS_PROMPT,
  parseBankJson,
  serializeBankJson,
  slugifyFilename,
  addNewQuestions,
  bankImportMessage,
  bankShareFilename,
  findBankByName,
  planBankImport,
} from './bankJson.ts';
import type { Bank, Question } from './data.ts';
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

// ---------- Bank sharing ----------

function q(prompt: string, choices: string[], extra: Partial<Question> = {}): Question {
  return {
    id: `q-${prompt}-${choices.join('|')}`,
    type: 'multiple-choice',
    prompt,
    choices,
    correctIndices: [0],
    explanation: '',
    keepAnswerOrder: false,
    flagged: false,
    ...extra,
  };
}

function bank(id: string, name: string, questions: Question[]): Bank {
  return { id, name, questions, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
}

const NOW = '2026-12-23T12:00:00.000Z';

test('shared bank file keeps the Leaf format and leaves out flags, ids, and stats', () => {
  const questions = [q('Capital of France?', ['London', 'Paris'], { flagged: true, keepAnswerOrder: true, explanation: 'Paris.' })];
  const text = serializeBankJson('World Capitals', questions);
  const obj = JSON.parse(text);
  assert.equal(obj.format, 'leaf-bank');
  assert.equal(obj.version, 1);
  assert.equal(obj.name, 'World Capitals');
  assert.deepEqual(obj.questions[0], {
    prompt: 'Capital of France?',
    choices: ['London', 'Paris'],
    correct: [0],
    explanation: 'Paris.',
    keepAnswerOrder: true,
  });
  for (const personal of ['flagged', '"id"', 'attempts', 'misses', 'stats', 'results']) {
    assert.ok(!text.includes(personal), personal);
  }
});

test('bank share file name follows the shared list file pattern', () => {
  const day = new Date(2026, 11, 23, 9, 0, 0);
  assert.equal(bankShareFilename('Biology: Chapter 4!', day), 'hp-leaf-bank-biology-chapter-4-2026-12-23.json');
  assert.equal(bankShareFilename('  ', day), 'hp-leaf-bank-bank-2026-12-23.json');
  assert.equal(bankShareFilename('Café Déjà', day), 'hp-leaf-bank-cafe-deja-2026-12-23.json');
});

test('addNewQuestions skips questions already in the bank, ignoring case and spacing', () => {
  const existing = [q('What is 2 + 2?', ['3', '4'], { flagged: true })];
  const incoming = [
    q('  what is 2 +  2? ', ['3', '4 '], { correctIndices: [1] }),
    q('What is 3 + 3?', ['5', '6']),
    q('What is 3 + 3?', ['5', '6']),
  ];
  const r = addNewQuestions(existing, incoming);
  assert.equal(r.added, 1);
  assert.equal(r.duplicates, 2);
  assert.equal(r.questions.length, 2);
  assert.equal(r.questions[0], existing[0], 'existing question untouched, flag kept');
  assert.equal(r.questions[1].flagged, false);
});

test('same prompt with different choices is not a duplicate', () => {
  const r = addNewQuestions([q('Pick one', ['A', 'B'])], [q('Pick one', ['A', 'C'])]);
  assert.equal(r.added, 1);
});

test('importing into an existing bank merges additively and keeps personal flags', () => {
  const banks = [bank('b1', 'Math', [q('One?', ['a', 'b'], { flagged: true })])];
  const plan = planBankImport(
    banks,
    { bankId: 'b1', newBankName: '', questions: [q('One?', ['a', 'b']), q('Two?', ['a', 'b'])] },
    NOW
  );
  assert.equal(plan.merged, true);
  assert.equal(plan.bankId, 'b1');
  assert.equal(plan.added, 1);
  assert.equal(plan.duplicates, 1);
  assert.equal(plan.banks.length, 1);
  assert.deepEqual(plan.banks[0].questions.map((x) => x.prompt), ['One?', 'Two?']);
  assert.equal(plan.banks[0].questions[0].flagged, true);
  assert.equal(plan.banks[0].updatedAt, NOW);
});

test('a new bank whose name matches an existing bank merges into it instead of making a copy', () => {
  const banks = [bank('b1', 'Biology Chapter 4', [q('Cell?', ['a', 'b'])])];
  const plan = planBankImport(
    banks,
    { bankId: null, newBankName: 'biology  chapter 4', questions: [q('Cell?', ['a', 'b']), q('DNA?', ['a', 'b'])] },
    NOW
  );
  assert.equal(plan.merged, true);
  assert.equal(plan.bankId, 'b1');
  assert.equal(plan.banks.length, 1);
  assert.equal(plan.banks[0].name, 'Biology Chapter 4');
  assert.equal(plan.added, 1);
  assert.equal(findBankByName(banks, 'BIOLOGY CHAPTER 4')?.id, 'b1');
});

test('re-importing the same shared bank adds nothing', () => {
  const shared = serializeBankJson('History', [q('Year?', ['1776', '1492'])]);
  const parsed = parseBankJson(shared);
  assert.ok(parsed.ok);
  if (!parsed.ok) return;
  const first = planBankImport([], { bankId: null, newBankName: parsed.bankName, questions: parsed.questions }, NOW);
  assert.equal(first.merged, false);
  assert.equal(first.added, 1);
  const again = planBankImport(first.banks, { bankId: null, newBankName: parsed.bankName, questions: parsed.questions }, NOW);
  assert.equal(again.merged, true);
  assert.equal(again.added, 0);
  assert.equal(again.duplicates, 1);
  assert.equal(again.banks[0].questions.length, 1);
  assert.equal(bankImportMessage(again, 0), 'No new questions (1 already in bank).');
});

test('legacy Leaf JSON, a bare question list, and AI-style JSON still import', () => {
  const legacy = JSON.stringify({ format: 'leaf-bank', version: 1, name: 'Legacy', questions: [{ prompt: 'P?', choices: ['x', 'y'], correct: [1] }] });
  const bare = JSON.stringify([{ question: 'P?', options: ['x', 'y'], answer: 'y' }]);
  const ai = '```json\n' + JSON.stringify({ name: 'AI', questions: [{ prompt: 'P?', choices: ['x', 'y'], correct: [1], explanation: '' }] }) + '\n```';
  for (const text of [legacy, bare, ai]) {
    const parsed = parseBankJson(text);
    assert.ok(parsed.ok, text);
    if (!parsed.ok) continue;
    const plan = planBankImport([], { bankId: null, newBankName: parsed.bankName || 'Imported Bank', questions: parsed.questions }, NOW);
    assert.equal(plan.added, 1);
    assert.deepEqual(plan.banks[0].questions[0].correctIndices, [1]);
  }
  // A legacy file imported into a bank that already has the question skips it.
  const parsed = parseBankJson(legacy);
  if (!parsed.ok) return;
  const banks = [bank('b1', 'Other name', [q('P?', ['x', 'y'])])];
  const plan = planBankImport(banks, { bankId: 'b1', newBankName: '', questions: parsed.questions }, NOW);
  assert.equal(plan.added, 0);
  assert.equal(plan.duplicates, 1);
});

test('import feedback stays short', () => {
  assert.equal(bankImportMessage({ merged: false, added: 1, duplicates: 0, skipped: 0 }, 0), 'Imported 1 question.');
  assert.equal(bankImportMessage({ merged: false, added: 4, duplicates: 0, skipped: 0 }, 2), 'Imported 4 questions (2 skipped).');
  assert.equal(bankImportMessage({ merged: true, added: 3, duplicates: 2, skipped: 0 }, 1), 'Added 3 questions (2 already in bank, 1 skipped).');
  assert.equal(bankImportMessage({ merged: true, added: 0, duplicates: 0, skipped: 0 }, 0), 'No new questions.');
});
