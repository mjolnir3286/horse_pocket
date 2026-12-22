import type { AppData, Question, QuestionStats, QuizResult } from './data.ts';

/** Puts an item back at its old position, or at the end if the list got shorter. */
function insertAt<T>(list: readonly T[], item: T, index: number): T[] {
  const next = [...list];
  next.splice(Math.max(0, Math.min(index, next.length)), 0, item);
  return next;
}

/** Puts an ID back at its old position in a quiz's list, if it is missing. */
function insertIdAt(ids: readonly string[], id: string, index: number): string[] {
  if (ids.includes(id)) return [...ids];
  return insertAt(ids, id, index);
}

/** A deleted question, where it was in its bank, the bank's updated time, and the quiz lists and stats that dropped it. */
export interface DeletedQuestion {
  bankId: string;
  question: Question;
  index: number;
  bankUpdatedAt: string;
  quizzes: { quizId: string; at: number }[];
  stats: QuestionStats[string] | undefined;
}

export function captureDeletedQuestion(data: AppData, bankId: string, questionId: string): DeletedQuestion | null {
  const bank = data.banks.find((b) => b.id === bankId);
  const index = bank ? bank.questions.findIndex((q) => q.id === questionId) : -1;
  if (!bank || index < 0) return null;
  return {
    bankId,
    question: bank.questions[index],
    index,
    bankUpdatedAt: bank.updatedAt,
    quizzes: data.quizzes.flatMap((qz) => {
      const at = qz.questionIds.indexOf(questionId);
      return at < 0 ? [] : [{ quizId: qz.id, at }];
    }),
    stats: data.questionStats[questionId],
  };
}

/** Puts a deleted question back in its bank, in the quizzes that listed it, and with its stats. Does nothing if the bank is gone or the question is back. */
export function restoreDeletedQuestion(data: AppData, deleted: DeletedQuestion): AppData {
  const bank = data.banks.find((b) => b.id === deleted.bankId);
  if (!bank || bank.questions.some((q) => q.id === deleted.question.id)) return data;
  const banks = data.banks.map((b) =>
    b.id === deleted.bankId ? { ...b, questions: insertAt(b.questions, deleted.question, deleted.index), updatedAt: deleted.bankUpdatedAt } : b
  );
  const links = new Map(deleted.quizzes.map((l) => [l.quizId, l.at]));
  const quizzes = data.quizzes.map((qz) => {
    const at = links.get(qz.id);
    return at === undefined ? qz : { ...qz, questionIds: insertIdAt(qz.questionIds, deleted.question.id, at) };
  });
  const questionStats = deleted.stats === undefined || deleted.question.id in data.questionStats ? data.questionStats : { ...data.questionStats, [deleted.question.id]: deleted.stats };
  return { ...data, banks, quizzes, questionStats };
}

/** A deleted quiz result and where it was. */
export interface DeletedResult {
  result: QuizResult;
  index: number;
}

export function captureDeletedResult(data: AppData, resultId: string): DeletedResult | null {
  const index = data.results.findIndex((r) => r.id === resultId);
  return index < 0 ? null : { result: data.results[index], index };
}

export function restoreDeletedResult(data: AppData, deleted: DeletedResult): AppData {
  if (data.results.some((r) => r.id === deleted.result.id)) return data;
  return { ...data, results: insertAt(data.results, deleted.result, deleted.index) };
}

