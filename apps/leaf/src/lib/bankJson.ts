/**
 * Leaf JSON import/export and "Copy AI instructions" prompt.
 * Pure TypeScript with no React or @hp/shared imports so node --test can run it.
 */
import {
  CHOICE_MAX,
  EXPLANATION_MAX,
  MAX_CHOICES,
  MAX_QUESTIONS_PER_BANK,
  MIN_CHOICES,
  NAME_MAX,
  PROMPT_MAX,
  MAX_BANKS,
  cleanText,
  inferQuestionType,
  newId,
  type Bank,
  type Question,
} from './data.ts';

export const LEAF_BANK_FORMAT = 'leaf-bank';
export const LEAF_BANK_VERSION = 1;
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const AI_INSTRUCTIONS_PROMPT = [
  'Turn my study notes into a JSON question bank for the Leaf study app using this exact format:',
  '',
  '{',
  '  "format": "' + LEAF_BANK_FORMAT + '",',
  '  "version": ' + LEAF_BANK_VERSION + ',',
  '  "name": "Short topic name",',
  '  "questions": [',
  '    {',
  '      "prompt": "What is the capital of France?",',
  '      "choices": ["London", "Paris", "Rome", "Madrid"],',
  '      "correct": [1],',
  '      "explanation": "Paris has been France\u2019s capital since 987."',
  '    },',
  '    {',
  '      "prompt": "Sound travels faster through water than air.",',
  '      "choices": ["True", "False"],',
  '      "correct": [0],',
  '      "explanation": "Water molecules are packed closer together than air molecules."',
  '    },',
  '    {',
  '      "prompt": "Which of these are prime numbers?",',
  '      "choices": ["2", "9", "11", "15"],',
  '      "correct": [0, 2],',
  '      "explanation": "2 and 11 are only divisible by 1 and themselves."',
  '    }',
  '  ]',
  '}',
  '',
  'Rules:',
  '- Reply with valid JSON only (no extra commentary or markdown fences).',
  '- "correct" is an array of 0-based indices into "choices" (e.g., [0] for the first choice, [0, 2] for select-many).',
  '- Use ["True", "False"] for true/false questions, 2 to 8 choices for multiple choice, and multiple indices in "correct" for select-many.',
  '- Keep "explanation" short and clear (or "" if none).',
  '- Base every question only on the notes I provide below:',
  '',
].join('\n');

export interface SkippedQuestion {
  index: number;
  reason: string;
}

export type BankParseResult =
  | {
      ok: true;
      bankName: string;
      questions: Question[];
      skipped: SkippedQuestion[];
    }
  | {
      ok: false;
      error: string;
      skipped?: SkippedQuestion[];
    };

/** Strips markdown code fences and surrounding prose around the outermost JSON object or array. */
export function extractJsonText(raw: string): string {
  let text = raw.trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    text = fenced[1].trim();
  }
  const firstObj = text.indexOf('{');
  const firstArr = text.indexOf('[');
  let start = -1;
  let endChar = '';
  if (firstObj !== -1 && (firstArr === -1 || firstObj < firstArr)) {
    start = firstObj;
    endChar = '}';
  } else if (firstArr !== -1) {
    start = firstArr;
    endChar = ']';
  }
  if (start !== -1) {
    const end = text.lastIndexOf(endChar);
    if (end > start) {
      return text.slice(start, end + 1);
    }
  }
  return text;
}

function safeJsonParse(text: string): unknown {
  return JSON.parse(text, (key, value) => {
    if (UNSAFE_KEYS.has(key)) return undefined;
    return value;
  });
}

function parseCorrectIndices(raw: Record<string, unknown>, choices: string[]): number[] {
  const rawCorrect = raw.correct ?? raw.correctIndices ?? raw.answer ?? raw.answers;
  const values = Array.isArray(rawCorrect) ? rawCorrect : rawCorrect !== undefined ? [rawCorrect] : [];
  const indices = new Set<number>();

  for (const val of values) {
    if (typeof val === 'number' && Number.isInteger(val) && val >= 0 && val < choices.length) {
      indices.add(val);
    } else if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed) continue;
      const byText = choices.findIndex((c) => c.toLowerCase() === trimmed.toLowerCase());
      if (byText !== -1) {
        indices.add(byText);
        continue;
      }
      const letterMatch = trimmed.match(/^([A-H])[).]?$/i);
      if (letterMatch) {
        const idx = letterMatch[1].toUpperCase().charCodeAt(0) - 65;
        if (idx >= 0 && idx < choices.length) indices.add(idx);
      }
    }
  }
  return [...indices].sort((a, b) => a - b);
}

function parseSingleQuestion(raw: unknown): { ok: true; question: Question } | { ok: false; reason: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, reason: 'Not a question object.' };
  }
  const rec = raw as Record<string, unknown>;
  const prompt = cleanText(rec.prompt ?? rec.question ?? rec.q, PROMPT_MAX);
  if (!prompt) return { ok: false, reason: 'Missing question text.' };

  const rawChoices = rec.choices ?? rec.options ?? rec.answers;
  if (!Array.isArray(rawChoices)) {
    return { ok: false, reason: 'Missing choices list.' };
  }

  const choices: string[] = [];
  const objectCorrectIndices: number[] = [];
  for (const item of rawChoices) {
    if (choices.length >= MAX_CHOICES) break;
    if (typeof item === 'string') {
      const text = cleanText(item, CHOICE_MAX);
      if (text) choices.push(text);
    } else if (item && typeof item === 'object' && !Array.isArray(item)) {
      const obj = item as Record<string, unknown>;
      const text = cleanText(obj.text ?? obj.label ?? obj.choice, CHOICE_MAX);
      if (text) {
        if (obj.correct === true || obj.isCorrect === true) {
          objectCorrectIndices.push(choices.length);
        }
        choices.push(text);
      }
    }
  }

  if (choices.length < MIN_CHOICES) {
    return { ok: false, reason: 'Needs at least 2 choices.' };
  }

  const correctIndices =
    objectCorrectIndices.length > 0 ? objectCorrectIndices : parseCorrectIndices(rec, choices);

  if (correctIndices.length === 0) {
    return { ok: false, reason: 'No valid correct answer marked.' };
  }

  const type = inferQuestionType(choices, correctIndices, rec.type);
  const finalChoices = type === 'true-false' ? ['True', 'False'] : choices;
  const finalCorrect =
    type === 'true-false' || type === 'multiple-choice' ? [correctIndices[0]] : correctIndices;

  return {
    ok: true,
    question: {
      id: newId('q'),
      type,
      prompt,
      choices: finalChoices,
      correctIndices: finalCorrect,
      explanation: cleanText(rec.explanation ?? rec.why ?? rec.rationale, EXPLANATION_MAX),
      keepAnswerOrder: Boolean(rec.keepAnswerOrder),
      flagged: false,
    },
  };
}

/**
 * Parses and validates Leaf bank JSON with partial import support.
 */
export function parseBankJson(rawText: string): BankParseResult {
  const bytes = new TextEncoder().encode(rawText).byteLength;
  if (bytes === 0 || !rawText.trim()) {
    return { ok: false, error: 'Paste JSON or pick a file first.' };
  }
  if (bytes > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'File is too large (2 MB max).' };
  }

  const extracted = extractJsonText(rawText);
  let parsed: unknown;
  try {
    parsed = safeJsonParse(extracted);
  } catch {
    return { ok: false, error: 'That JSON could not be read.' };
  }

  let bankName = '';
  let rawQuestions: unknown[];
  if (Array.isArray(parsed)) {
    rawQuestions = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const rec = parsed as Record<string, unknown>;
    if (typeof rec.version === 'number' && rec.version > LEAF_BANK_VERSION) {
      return { ok: false, error: 'This file is from a newer version of Leaf.' };
    }
    bankName = cleanText(rec.name ?? rec.title ?? rec.bank, NAME_MAX);
    if (!Array.isArray(rec.questions)) {
      return { ok: false, error: 'JSON needs a "questions" array.' };
    }
    rawQuestions = rec.questions;
  } else {
    return { ok: false, error: 'JSON needs a bank object or a list of questions.' };
  }

  if (rawQuestions.length === 0) {
    return { ok: false, error: 'No questions found in that JSON.' };
  }

  const questions: Question[] = [];
  const skipped: SkippedQuestion[] = [];
  const limit = Math.min(rawQuestions.length, MAX_QUESTIONS_PER_BANK);
  for (let i = 0; i < limit; i++) {
    const res = parseSingleQuestion(rawQuestions[i]);
    if (res.ok) {
      questions.push(res.question);
    } else {
      skipped.push({ index: i + 1, reason: res.reason });
    }
  }

  if (questions.length === 0) {
    return { ok: false, error: 'No valid questions found.', skipped };
  }

  return { ok: true, bankName, questions, skipped };
}

/**
 * Exports a bank or quiz question set as clean Leaf JSON (no history, flags, or scores).
 */
export function serializeBankJson(name: string, questions: readonly Question[]): string {
  const payload = {
    format: LEAF_BANK_FORMAT,
    version: LEAF_BANK_VERSION,
    name: cleanText(name, NAME_MAX) || 'Leaf Bank',
    questions: questions.map((q) => {
      const item: Record<string, unknown> = {
        prompt: q.prompt,
        choices: q.choices,
        correct: q.correctIndices,
      };
      if (q.explanation) item.explanation = q.explanation;
      if (q.keepAnswerOrder) item.keepAnswerOrder = true;
      return item;
    }),
  };
  return JSON.stringify(payload, null, 2) + '\n';
}

export function slugifyFilename(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return (slug || 'leaf-bank') + '.json';
}

// ---------- Bank sharing: additive import with duplicate skipping ----------

function normalizeForMatch(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * What makes two questions the same: the same question text and the same choices, ignoring case and
 * spacing. Answers, explanations, and the lock-order setting don't count, so an edited copy of a
 * question that is already in the bank isn't added a second time.
 */
export function questionMatchKey(q: Pick<Question, 'prompt' | 'choices'>): string {
  return JSON.stringify([normalizeForMatch(q.prompt), q.choices.map(normalizeForMatch)]);
}

/** Adds the questions the bank doesn't have yet. Existing questions are never changed, so flags stay. */
export function addNewQuestions(
  existing: readonly Question[],
  incoming: readonly Question[]
): { questions: Question[]; added: number; duplicates: number; overflow: number } {
  const seen = new Set(existing.map(questionMatchKey));
  const added: Question[] = [];
  let duplicates = 0;
  let overflow = 0;
  for (const q of incoming) {
    const key = questionMatchKey(q);
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    if (existing.length + added.length >= MAX_QUESTIONS_PER_BANK) {
      overflow++;
      continue;
    }
    seen.add(key);
    added.push({ ...q, flagged: false });
  }
  return { questions: [...existing, ...added], added: added.length, duplicates, overflow };
}

/** A bank with this name, ignoring case and spacing, like the shared lists' same-name match. */
export function findBankByName(banks: readonly Bank[], name: string): Bank | undefined {
  const key = normalizeForMatch(name);
  if (!key) return undefined;
  return banks.find((b) => normalizeForMatch(b.name) === key);
}

export interface BankImportPlan {
  banks: Bank[];
  /** The bank the questions went into, or null when no bank could take them (bank limit reached). */
  bankId: string | null;
  /** True when the questions were merged into a bank that already existed. */
  merged: boolean;
  added: number;
  duplicates: number;
  /** Questions left out because the bank is full, or because the bank limit was reached. */
  skipped: number;
}

/**
 * Plans one bank import. Questions picked for an existing bank go into it. A new bank whose name
 * matches an existing bank is merged into that bank; otherwise a new bank is made. Only questions
 * the target bank doesn't already have are added, and nothing already saved is changed or removed.
 */
export function planBankImport(
  banks: readonly Bank[],
  target: { bankId: string | null; newBankName: string; questions: readonly Question[] },
  now: string,
  makeId: () => string = () => newId('bank')
): BankImportPlan {
  const targetBank = target.bankId
    ? banks.find((b) => b.id === target.bankId)
    : findBankByName(banks, target.newBankName);

  if (targetBank) {
    const id = targetBank.id;
    const result = addNewQuestions(targetBank.questions, target.questions);
    const next =
      result.added > 0
        ? banks.map((b) => (b.id === id ? { ...b, questions: result.questions, updatedAt: now } : b))
        : [...banks];
    return {
      banks: next,
      bankId: id,
      merged: true,
      added: result.added,
      duplicates: result.duplicates,
      skipped: result.overflow,
    };
  }

  if (banks.length >= MAX_BANKS) {
    return { banks: [...banks], bankId: null, merged: false, added: 0, duplicates: 0, skipped: target.questions.length };
  }
  const result = addNewQuestions([], target.questions);
  const created: Bank = {
    id: makeId(),
    name: target.newBankName,
    questions: result.questions,
    createdAt: now,
    updatedAt: now,
  };
  return {
    banks: [created, ...banks],
    bankId: created.id,
    merged: false,
    added: result.added,
    duplicates: result.duplicates,
    skipped: result.overflow,
  };
}

/** Leaf's short import feedback, such as "Added 3 questions (2 already in bank, 1 skipped)." */
export function bankImportMessage(
  plan: Pick<BankImportPlan, 'merged' | 'added' | 'duplicates' | 'skipped'>,
  invalid: number
): string {
  const skipped = invalid + plan.skipped;
  const notes: string[] = [];
  if (plan.duplicates > 0) notes.push(`${plan.duplicates} already in bank`);
  if (skipped > 0) notes.push(`${skipped} skipped`);
  const note = notes.length > 0 ? ` (${notes.join(', ')})` : '';
  if (plan.added === 0) return `No new questions${note}.`;
  return `${plan.merged ? 'Added' : 'Imported'} ${plan.added} ${plan.added === 1 ? 'question' : 'questions'}${note}.`;
}

function localDayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Shared bank file name, following the shared list files: `hp-leaf-bank-<name>-YYYY-MM-DD.json`. */
export function bankShareFilename(name: string, now: Date = new Date()): string {
  const slug = name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .slice(0, 40)
    .replace(/^-+|-+$/g, '');
  return `hp-leaf-bank-${slug || 'bank'}-${localDayKey(now)}.json`;
}
