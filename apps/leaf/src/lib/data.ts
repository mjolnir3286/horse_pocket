/**
 * Leaf data types, limits, and hardened sanitization.
 * Pure TypeScript with no React or @hp/shared imports so node --test can run it.
 */

export const DATA_STORE = 'leaf';
export const DATA_VERSION = 1;

export const MAX_BANKS = 200;
export const MAX_QUESTIONS_PER_BANK = 2000;
export const MAX_QUIZZES = 200;
export const MAX_RESULTS = 500;
export const NAME_MAX = 120;
export const PROMPT_MAX = 1000;
export const CHOICE_MAX = 400;
export const EXPLANATION_MAX = 1000;
export const MIN_CHOICES = 2;
export const MAX_CHOICES = 8;

export type QuestionType = 'multiple-choice' | 'select-many' | 'true-false';
export type SelectManyScoring = 'all-or-nothing' | 'partial';
export type QuizSelectionMode = 'random' | 'most-missed' | 'manual';
export type SessionMode = 'study' | 'exam' | 'flashcards';
export type GradedMode = 'study' | 'exam';

export interface Question {
  id: string;
  type: QuestionType;
  prompt: string;
  choices: string[];
  correctIndices: number[];
  explanation: string;
  keepAnswerOrder: boolean;
  flagged: boolean;
}

export interface Bank {
  id: string;
  name: string;
  questions: Question[];
  createdAt: string;
  updatedAt: string;
}

export interface Quiz {
  id: string;
  name: string;
  bankIds: string[];
  selectionMode: QuizSelectionMode;
  questionCount: number;
  questionIds: string[];
  selectManyScoring: SelectManyScoring;
  createdAt: string;
  updatedAt: string;
}

export interface QuizResult {
  id: string;
  quizId: string;
  quizName: string;
  mode: GradedMode;
  date: string;
  scorePercent: number;
  earnedPoints: number;
  totalQuestions: number;
  missedQuestionIds: string[];
}

/** Lightweight per-question history from graded Study and Exam sessions, keyed by question id. */
export interface QuestionStat {
  attempts: number;
  misses: number;
  lastMissedAt?: string;
}

export type QuestionStats = Record<string, QuestionStat>;

export interface AppData {
  banks: Bank[];
  quizzes: Quiz[];
  results: QuizResult[];
  starterSeeded: boolean;
  questionStats: QuestionStats;
}

export const EMPTY_DATA: AppData = {
  banks: [],
  quizzes: [],
  results: [],
  starterSeeded: false,
  questionStats: {},
};

const MAX_STAT_COUNT = 1_000_000;

function cleanCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(MAX_STAT_COUNT, Math.floor(value)));
}

/** Keeps stats only for questions that still exist, rebuilt from known fields. Missing stats become {}. */
export function sanitizeQuestionStats(raw: unknown, validQuestionIds: ReadonlySet<string>): QuestionStats {
  const out: QuestionStats = {};
  if (!isPlainRecord(raw)) return out;
  for (const [id, value] of Object.entries(raw)) {
    if (!validQuestionIds.has(id) || !isPlainRecord(value)) continue;
    const attempts = cleanCount(value.attempts);
    const misses = Math.min(attempts, cleanCount(value.misses));
    if (attempts === 0) continue;
    const stat: QuestionStat = { attempts, misses };
    if (misses > 0 && typeof value.lastMissedAt === 'string' && !Number.isNaN(Date.parse(value.lastMissedAt))) {
      stat.lastMissedAt = value.lastMissedAt.slice(0, 40);
    }
    out[id] = stat;
  }
  return out;
}

/**
 * Records one graded session: every question in it counts as an attempt, and each missed
 * question adds a miss with the session time. Unknown question ids are ignored.
 */
export function recordSessionStats(
  stats: QuestionStats,
  questionIds: readonly string[],
  missedQuestionIds: readonly string[],
  at: string,
  validQuestionIds?: ReadonlySet<string>
): QuestionStats {
  const next: QuestionStats = { ...stats };
  const missed = new Set(missedQuestionIds);
  for (const id of new Set(questionIds)) {
    if (validQuestionIds && !validQuestionIds.has(id)) continue;
    const prev = next[id] ?? { attempts: 0, misses: 0 };
    const stat: QuestionStat = { ...prev, attempts: prev.attempts + 1 };
    if (missed.has(id)) {
      stat.misses = prev.misses + 1;
      stat.lastMissedAt = at;
    }
    next[id] = stat;
  }
  return next;
}

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function newId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  for (const key of Object.keys(value)) {
    if (UNSAFE_KEYS.has(key)) return false;
  }
  return true;
}

function cleanIsoDate(value: unknown, fallback: string): string {
  if (typeof value === 'string' && !Number.isNaN(Date.parse(value))) {
    return value.slice(0, 40);
  }
  return fallback;
}

export function inferQuestionType(choices: string[], correctIndices: number[], explicit?: unknown): QuestionType {
  if (
    choices.length === 2 &&
    choices[0].toLowerCase() === 'true' &&
    choices[1].toLowerCase() === 'false'
  ) {
    return 'true-false';
  }
  if (correctIndices.length > 1) return 'select-many';
  if (explicit === 'select-many') return 'select-many';
  if (explicit === 'true-false' && choices.length === 2) return 'true-false';
  return 'multiple-choice';
}

export function sanitizeQuestion(raw: unknown): Question | null {
  if (!isPlainRecord(raw)) return null;
  const prompt = cleanText(raw.prompt, PROMPT_MAX);
  if (!prompt) return null;

  if (!Array.isArray(raw.choices)) return null;
  const choices = raw.choices
    .map((c) => cleanText(c, CHOICE_MAX))
    .filter((c) => c.length > 0)
    .slice(0, MAX_CHOICES);
  if (choices.length < MIN_CHOICES) return null;

  if (!Array.isArray(raw.correctIndices)) return null;
  const correctSet = new Set<number>();
  for (const idx of raw.correctIndices) {
    if (typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx < choices.length) {
      correctSet.add(idx);
    }
  }
  if (correctSet.size === 0) return null;
  const correctIndices = [...correctSet].sort((a, b) => a - b);

  const type = inferQuestionType(choices, correctIndices, raw.type);
  const finalChoices = type === 'true-false' ? ['True', 'False'] : choices;
  const finalCorrect =
    type === 'true-false' || type === 'multiple-choice' ? [correctIndices[0]] : correctIndices;

  const id = cleanText(raw.id, 64) || newId('q');
  return {
    id,
    type,
    prompt,
    choices: finalChoices,
    correctIndices: finalCorrect,
    explanation: cleanText(raw.explanation, EXPLANATION_MAX),
    keepAnswerOrder: Boolean(raw.keepAnswerOrder),
    flagged: Boolean(raw.flagged),
  };
}

function sanitizeBank(raw: unknown, now: string): Bank | null {
  if (!isPlainRecord(raw)) return null;
  const name = cleanText(raw.name, NAME_MAX);
  if (!name) return null;
  const rawQuestions = Array.isArray(raw.questions) ? raw.questions : [];
  const questions: Question[] = [];
  const seenIds = new Set<string>();
  for (const rq of rawQuestions) {
    if (questions.length >= MAX_QUESTIONS_PER_BANK) break;
    const q = sanitizeQuestion(rq);
    if (!q) continue;
    if (seenIds.has(q.id)) q.id = newId('q');
    seenIds.add(q.id);
    questions.push(q);
  }
  return {
    id: cleanText(raw.id, 64) || newId('bank'),
    name,
    questions,
    createdAt: cleanIsoDate(raw.createdAt, now),
    updatedAt: cleanIsoDate(raw.updatedAt, now),
  };
}

function sanitizeQuiz(raw: unknown, validBankIds: Set<string>, validQuestionIds: Set<string>, now: string): Quiz | null {
  if (!isPlainRecord(raw)) return null;
  const name = cleanText(raw.name, NAME_MAX);
  if (!name) return null;
  const bankIds = Array.isArray(raw.bankIds)
    ? [...new Set(raw.bankIds.filter((id): id is string => typeof id === 'string' && validBankIds.has(id)))]
    : [];
  const questionIds = Array.isArray(raw.questionIds)
    ? [...new Set(raw.questionIds.filter((id): id is string => typeof id === 'string' && validQuestionIds.has(id)))]
    : [];
  const selectionMode: QuizSelectionMode =
    raw.selectionMode === 'manual' ? 'manual' : raw.selectionMode === 'most-missed' ? 'most-missed' : 'random';
  const selectManyScoring: SelectManyScoring = raw.selectManyScoring === 'partial' ? 'partial' : 'all-or-nothing';
  const rawCount = typeof raw.questionCount === 'number' && Number.isFinite(raw.questionCount) ? Math.floor(raw.questionCount) : questionIds.length;
  const questionCount = Math.max(1, Math.min(MAX_QUESTIONS_PER_BANK, rawCount || 1));

  return {
    id: cleanText(raw.id, 64) || newId('quiz'),
    name,
    bankIds,
    selectionMode,
    questionCount,
    questionIds,
    selectManyScoring,
    createdAt: cleanIsoDate(raw.createdAt, now),
    updatedAt: cleanIsoDate(raw.updatedAt, now),
  };
}

function sanitizeResult(raw: unknown, now: string): QuizResult | null {
  if (!isPlainRecord(raw)) return null;
  const quizName = cleanText(raw.quizName, NAME_MAX);
  if (!quizName) return null;
  const mode: GradedMode = raw.mode === 'exam' ? 'exam' : 'study';
  const totalQuestions =
    typeof raw.totalQuestions === 'number' && Number.isInteger(raw.totalQuestions) && raw.totalQuestions > 0
      ? Math.min(raw.totalQuestions, MAX_QUESTIONS_PER_BANK)
      : 0;
  if (totalQuestions === 0) return null;
  const earnedPoints =
    typeof raw.earnedPoints === 'number' && Number.isFinite(raw.earnedPoints)
      ? Math.max(0, Math.min(totalQuestions, raw.earnedPoints))
      : 0;
  const scorePercent =
    typeof raw.scorePercent === 'number' && Number.isFinite(raw.scorePercent)
      ? Math.max(0, Math.min(100, Math.round(raw.scorePercent)))
      : Math.round((earnedPoints / totalQuestions) * 100);
  const missedQuestionIds = Array.isArray(raw.missedQuestionIds)
    ? [...new Set(raw.missedQuestionIds.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 64))]
    : [];

  return {
    id: cleanText(raw.id, 64) || newId('res'),
    quizId: cleanText(raw.quizId, 64),
    quizName,
    mode,
    date: cleanIsoDate(raw.date, now),
    scorePercent,
    earnedPoints: Math.round(earnedPoints * 100) / 100,
    totalQuestions,
    missedQuestionIds,
  };
}

/**
 * Rebuilds AppData from known fields only. Returns null if the input is not a usable Leaf record.
 */
export function sanitizeData(raw: unknown): AppData | null {
  if (!isPlainRecord(raw)) return null;
  if (!('banks' in raw) && !('quizzes' in raw) && !('results' in raw) && !('starterSeeded' in raw)) {
    return null;
  }
  const now = new Date().toISOString();

  const banks: Bank[] = [];
  const validBankIds = new Set<string>();
  const validQuestionIds = new Set<string>();
  if (Array.isArray(raw.banks)) {
    for (const rb of raw.banks) {
      if (banks.length >= MAX_BANKS) break;
      const bank = sanitizeBank(rb, now);
      if (!bank) continue;
      if (validBankIds.has(bank.id)) bank.id = newId('bank');
      validBankIds.add(bank.id);
      for (const q of bank.questions) validQuestionIds.add(q.id);
      banks.push(bank);
    }
  }

  const quizzes: Quiz[] = [];
  const seenQuizIds = new Set<string>();
  if (Array.isArray(raw.quizzes)) {
    for (const rq of raw.quizzes) {
      if (quizzes.length >= MAX_QUIZZES) break;
      const quiz = sanitizeQuiz(rq, validBankIds, validQuestionIds, now);
      if (!quiz) continue;
      if (seenQuizIds.has(quiz.id)) quiz.id = newId('quiz');
      seenQuizIds.add(quiz.id);
      quizzes.push(quiz);
    }
  }

  const results: QuizResult[] = [];
  const seenResultIds = new Set<string>();
  if (Array.isArray(raw.results)) {
    for (const rr of raw.results) {
      if (results.length >= MAX_RESULTS) break;
      const result = sanitizeResult(rr, now);
      if (!result) continue;
      if (seenResultIds.has(result.id)) result.id = newId('res');
      seenResultIds.add(result.id);
      results.push(result);
    }
  }

  return {
    banks,
    quizzes,
    results,
    starterSeeded: Boolean(raw.starterSeeded),
    questionStats: sanitizeQuestionStats(raw.questionStats, validQuestionIds),
  };
}

export function buildQuestionLookup(banks: readonly Bank[]): Map<string, { bankId: string; question: Question }> {
  const map = new Map<string, { bankId: string; question: Question }>();
  for (const bank of banks) {
    for (const question of bank.questions) {
      map.set(question.id, { bankId: bank.id, question });
    }
  }
  return map;
}

export function resolveQuizQuestions(quiz: Quiz, banks: readonly Bank[]): Question[] {
  const lookup = buildQuestionLookup(banks);
  const out: Question[] = [];
  for (const id of quiz.questionIds) {
    const found = lookup.get(id);
    if (found) out.push(found.question);
  }
  return out;
}

export function questionsInBanks(bankIds: readonly string[], banks: readonly Bank[]): Question[] {
  const idSet = new Set(bankIds);
  const out: Question[] = [];
  for (const bank of banks) {
    if (idSet.has(bank.id)) out.push(...bank.questions);
  }
  return out;
}
