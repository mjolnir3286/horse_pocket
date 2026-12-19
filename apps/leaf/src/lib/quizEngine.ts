/**
 * Quiz shuffling, order-dependent answer detection, and scoring.
 * Pure TypeScript with no React or @hp/shared imports so node --test can run it.
 */
import type { Question, QuestionStat, SelectManyScoring } from './data.ts';

export type AnswerOrderMode = 'shuffle' | 'pin-end' | 'keep-all';
export type ScoreBand = 'good' | 'mid' | 'low';

export interface ShuffledChoice {
  text: string;
  originalIndex: number;
  isCorrect: boolean;
}

export interface SessionQuestion {
  question: Question;
  choices: ShuffledChoice[];
  orderMode: AnswerOrderMode;
}

const PINNED_CHOICE_RE =
  /^(all|none|both|neither)\s+of\s+(the\s+above|these|the\s+following|them)\b|^(all|none)\s+above\b/i;

const LETTER_REFERENCE_RE =
  /\b(?:both|either|neither|only|all\s+of)\s+[A-H](?:\s*,\s*[A-H])*(?:\s*(?:,|and|or|nor)\s*[A-H])\b|\b[A-H]\s+(?:and|or|nor)\s+[A-H]\s+only\b|\b(?:choice|option|answer)s?\s+[A-H]\b/i;

export function choiceLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

export function isPinnedChoice(text: string): boolean {
  return PINNED_CHOICE_RE.test(text.trim());
}

export function hasLetterReference(choices: readonly string[]): boolean {
  return choices.some((c) => LETTER_REFERENCE_RE.test(c.trim()));
}

/**
 * Determines how a question's answer choices should be ordered.
 * - True/False and explicit keepAnswerOrder keep full order.
 * - Choices referring to other answers by letter ("Both A and B") keep full order.
 * - Phrases like "All of the above", "None of the above", "Both of these" stay pinned at the end while others shuffle.
 */
export function detectAnswerOrderMode(question: Pick<Question, 'type' | 'choices' | 'keepAnswerOrder'>): AnswerOrderMode {
  if (question.type === 'true-false' || question.keepAnswerOrder) return 'keep-all';
  if (hasLetterReference(question.choices)) return 'keep-all';
  if (question.choices.some(isPinnedChoice)) return 'pin-end';
  return 'shuffle';
}

export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function prepareChoices(question: Question, rng: () => number = Math.random): { choices: ShuffledChoice[]; orderMode: AnswerOrderMode } {
  const correctSet = new Set(question.correctIndices);
  const all: ShuffledChoice[] = question.choices.map((text, originalIndex) => ({
    text,
    originalIndex,
    isCorrect: correctSet.has(originalIndex),
  }));
  const orderMode = detectAnswerOrderMode(question);
  if (orderMode === 'keep-all') {
    return { choices: all, orderMode };
  }
  if (orderMode === 'pin-end') {
    const unpinned = all.filter((c) => !isPinnedChoice(c.text));
    const pinned = all.filter((c) => isPinnedChoice(c.text));
    return { choices: [...shuffleArray(unpinned, rng), ...pinned], orderMode };
  }
  return { choices: shuffleArray(all, rng), orderMode };
}

export function prepareSessionQuestions(
  questions: readonly Question[],
  options: { shuffleQuestions?: boolean; rng?: () => number } = {}
): SessionQuestion[] {
  const rng = options.rng ?? Math.random;
  const ordered = options.shuffleQuestions === false ? [...questions] : shuffleArray(questions, rng);
  return ordered.map((question) => {
    const { choices, orderMode } = prepareChoices(question, rng);
    return { question, choices, orderMode };
  });
}

export function drawRandomQuestionIds(
  availableIds: readonly string[],
  count: number,
  rng: () => number = Math.random
): string[] {
  const clamped = Math.max(0, Math.min(availableIds.length, Math.floor(count)));
  return shuffleArray(availableIds, rng).slice(0, clamped);
}

/**
 * Scores a single question from 0 to 1.
 * - Multiple choice & True/False: 1 if exact single match, else 0.
 * - Select-many all-or-nothing: 1 if exact match, else 0.
 * - Select-many partial credit: each correct pick earns 1/C and each wrong pick subtracts 1/C,
 *   clamped at 0, and checking every box (when at least one wrong choice exists) earns 0.
 */
export function scoreQuestion(
  question: Pick<Question, 'type' | 'choices' | 'correctIndices'>,
  selectedOriginalIndices: readonly number[],
  selectManyScoring: SelectManyScoring
): { points: number; isFullyCorrect: boolean } {
  const selected = new Set(selectedOriginalIndices);
  const correct = new Set(question.correctIndices);

  const exactMatch =
    selected.size === correct.size && [...correct].every((idx) => selected.has(idx));

  if (question.type !== 'select-many' || selectManyScoring === 'all-or-nothing') {
    return { points: exactMatch ? 1 : 0, isFullyCorrect: exactMatch };
  }

  if (exactMatch) return { points: 1, isFullyCorrect: true };
  if (selected.size === 0 || correct.size === 0) return { points: 0, isFullyCorrect: false };
  if (selected.size >= question.choices.length && correct.size < question.choices.length) {
    return { points: 0, isFullyCorrect: false };
  }

  let correctPicks = 0;
  let wrongPicks = 0;
  for (const idx of selected) {
    if (correct.has(idx)) correctPicks++;
    else wrongPicks++;
  }
  const share = 1 / correct.size;
  const raw = (correctPicks - wrongPicks) * share;
  const points = Math.max(0, Math.min(1, raw));
  return { points: Math.round(points * 1000) / 1000, isFullyCorrect: false };
}

/** Score color band: green 80%+, amber 60–79%, red under 60%. */
export function scoreBand(percent: number): ScoreBand {
  if (percent >= 80) return 'good';
  if (percent >= 60) return 'mid';
  return 'low';
}

/**
 * Ranks questions by how often they were missed: misses desc, then miss rate (misses / attempts) desc,
 * then most recently missed first. Questions never missed are left out. Returns at most count ids.
 */
export function drawMostMissedQuestionIds(
  questionIds: readonly string[],
  stats: Readonly<Record<string, QuestionStat>>,
  count: number
): string[] {
  const rate = (s: QuestionStat) => (s.attempts > 0 ? s.misses / s.attempts : 0);
  const time = (s: QuestionStat) => (s.lastMissedAt ? Date.parse(s.lastMissedAt) || 0 : 0);
  const missed = [...new Set(questionIds)].filter((id) => (stats[id]?.misses ?? 0) > 0);
  missed.sort((a, b) => {
    const sa = stats[a];
    const sb = stats[b];
    return sb.misses - sa.misses || rate(sb) - rate(sa) || time(sb) - time(sa);
  });
  const clamped = Math.max(0, Math.min(missed.length, Math.floor(count) || 0));
  return missed.slice(0, clamped);
}
