import { useMemo, useState } from 'react';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Flag, RotateCcw, X } from 'lucide-react';
import type { GradedMode, Question, SelectManyScoring } from '../lib/data';
import {
  choiceLetter,
  prepareSessionQuestions,
  scoreBand,
  scoreQuestion,
  type SessionQuestion,
} from '../lib/quizEngine';

interface Props {
  quizName: string;
  mode: GradedMode;
  questions: readonly Question[];
  selectManyScoring: SelectManyScoring;
  flaggedIds: ReadonlySet<string>;
  onToggleFlag: (questionId: string) => void;
  onComplete: (summary: {
    scorePercent: number;
    earnedPoints: number;
    totalQuestions: number;
    missedQuestionIds: string[];
  }) => void;
  onRetryMissed: (missedIds: string[]) => void;
  onExit: () => void;
}

export default function QuizSessionView({
  quizName,
  mode,
  questions,
  selectManyScoring,
  flaggedIds,
  onToggleFlag,
  onComplete,
  onRetryMissed,
  onExit,
}: Props) {
  const [sessionQuestions] = useState<SessionQuestion[]>(() =>
    prepareSessionQuestions(questions, { shuffleQuestions: true })
  );
  const [index, setIndex] = useState(0);
  // Map question.id -> selected originalIndices
  const [selections, setSelections] = useState<Record<string, number[]>>({});
  // For Study select-many: track whether user tapped "Check answer" for current selection
  const [checkedStudy, setCheckedStudy] = useState<Record<string, boolean>>({});
  // For Exam mode: locked question IDs
  const [lockedExam, setLockedExam] = useState<Record<string, boolean>>({});
  const [finished, setFinished] = useState(false);

  const current = sessionQuestions[index];
  const total = sessionQuestions.length;

  const summary = useMemo(() => {
    const breakdown = sessionQuestions.map((sq) => {
      const picked = selections[sq.question.id] ?? [];
      const res = scoreQuestion(sq.question, picked, selectManyScoring);
      return { sq, picked, ...res };
    });
    const earned = breakdown.reduce((sum, item) => sum + item.points, 0);
    const missed = breakdown.filter((item) => !item.isFullyCorrect).map((item) => item.sq.question.id);
    const scorePercent = total > 0 ? Math.round((earned / total) * 100) : 0;
    return {
      earnedPoints: Math.round(earned * 100) / 100,
      totalQuestions: total,
      scorePercent,
      missedQuestionIds: missed,
      breakdown,
    };
  }, [sessionQuestions, selections, selectManyScoring, total]);

  if (!current) {
    return (
      <section className="view session-view">
        <button type="button" className="ghost-btn icon-btn session-back" onClick={onExit} aria-label="Back" title="Back">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <p className="muted">No questions available for this quiz.</p>
      </section>
    );
  }

  const finishSession = () => {
    setFinished(true);
    onComplete({
      scorePercent: summary.scorePercent,
      earnedPoints: summary.earnedPoints,
      totalQuestions: summary.totalQuestions,
      missedQuestionIds: summary.missedQuestionIds,
    });
  };

  if (finished) {
    const band = scoreBand(summary.scorePercent);
    return (
      <section className="view session-view" aria-labelledby="session-results-title">
        <div className="session-top">
          <button type="button" className="ghost-btn icon-btn session-back" onClick={onExit} aria-label="Back to quizzes" title="Back to quizzes">
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <span className="mode-pill">{mode === 'exam' ? 'Exam' : 'Study'}</span>
        </div>

        <div className="card score-summary-card">
          <p className="muted small">{quizName}</p>
          <h2 id="session-results-title" className={`score-big score-${band}`}>
            {summary.scorePercent}%
          </h2>
          <p className="muted">
            {summary.earnedPoints} / {summary.totalQuestions} points
            {summary.missedQuestionIds.length === 0 ? ' — All correct!' : ` · ${summary.missedQuestionIds.length} missed`}
          </p>
          <div className="row-actions">
            {summary.missedQuestionIds.length > 0 && (
              <button
                type="button"
                className="primary-btn"
                onClick={() => onRetryMissed(summary.missedQuestionIds)}
              >
                <RotateCcw size={16} aria-hidden="true" /> Retry missed ({summary.missedQuestionIds.length})
              </button>
            )}
            <button type="button" className="secondary-btn" onClick={onExit}>
              Back to Quiz
            </button>
          </div>
        </div>

        <div className="review-list">
          {summary.breakdown.map(({ sq, picked, isFullyCorrect, points }, i) => {
            const pickedSet = new Set(picked);
            const isFlagged = flaggedIds.has(sq.question.id);
            return (
              <article key={sq.question.id} className="card review-item">
                <div className="review-item-head">
                  <span className="small muted">
                    Q{i + 1} · {isFullyCorrect ? 'Correct' : points > 0 ? `Partial (${Math.round(points * 100)}%)` : 'Missed'}
                  </span>
                  <button
                    type="button"
                    className={`ghost-btn icon-btn flag-btn ${isFlagged ? 'is-flagged' : ''}`}
                    aria-label={isFlagged ? 'Unflag question' : 'Flag question for review'}
                    aria-pressed={isFlagged}
                    onClick={() => onToggleFlag(sq.question.id)}
                  >
                    <Flag size={16} aria-hidden="true" />
                  </button>
                </div>
                <p className="question-prompt-small">{sq.question.prompt}</p>
                <ul className="review-choices">
                  {sq.choices.map((c, ci) => {
                    const wasPicked = pickedSet.has(c.originalIndex);
                    const cls = c.isCorrect
                      ? 'review-choice is-correct'
                      : wasPicked
                        ? 'review-choice is-wrong'
                        : 'review-choice';
                    return (
                      <li key={c.originalIndex} className={cls}>
                        <span className="choice-letter">{choiceLetter(ci)}</span>
                        <span>{c.text}</span>
                        {c.isCorrect && <Check size={15} aria-label="Correct" />}
                        {wasPicked && !c.isCorrect && <X size={15} aria-label="Your pick" />}
                      </li>
                    );
                  })}
                </ul>
                {sq.question.explanation && (
                  <p className="explanation-box small">{sq.question.explanation}</p>
                )}
              </article>
            );
          })}
        </div>
      </section>
    );
  }

  const q = current.question;
  const picked = selections[q.id] ?? [];
  const pickedSet = new Set(picked);
  const isLocked = mode === 'exam' && Boolean(lockedExam[q.id]);
  const isFlagged = flaggedIds.has(q.id);
  const isMulti = q.type === 'select-many';

  // In Study mode, single-answer questions reveal feedback immediately when picked;
  // select-many reveals feedback once user taps "Check answer" (and they can still switch answers).
  const showStudyFeedback =
    mode === 'study' && (isMulti ? Boolean(checkedStudy[q.id]) : picked.length > 0);
  const studyScore = showStudyFeedback ? scoreQuestion(q, picked, selectManyScoring) : null;

  const toggleChoice = (originalIndex: number) => {
    if (isLocked) return;
    if (isMulti) {
      const next = pickedSet.has(originalIndex)
        ? picked.filter((i) => i !== originalIndex)
        : [...picked, originalIndex];
      setSelections((prev) => ({ ...prev, [q.id]: next }));
      if (mode === 'study') {
        setCheckedStudy((prev) => ({ ...prev, [q.id]: false }));
      }
    } else {
      setSelections((prev) => ({ ...prev, [q.id]: [originalIndex] }));
    }
  };

  const lockExamAnswer = () => {
    if (picked.length === 0) return;
    setLockedExam((prev) => ({ ...prev, [q.id]: true }));
    if (index < total - 1) {
      setIndex((i) => i + 1);
    } else {
      finishSession();
    }
  };

  const allExamLocked =
    mode === 'exam' && sessionQuestions.every((sq) => Boolean(lockedExam[sq.question.id]));

  return (
    <section className="view session-view" aria-labelledby="session-q-title">
      <div className="session-top">
        <button type="button" className="ghost-btn icon-btn session-back" onClick={onExit} aria-label="Exit to quizzes" title="Exit to quizzes">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <span className="session-progress small muted">
          {index + 1} / {total}
        </span>
        <button
          type="button"
          className={`ghost-btn icon-btn flag-btn ${isFlagged ? 'is-flagged' : ''}`}
          aria-label={isFlagged ? 'Unflag question' : 'Flag question for review'}
          aria-pressed={isFlagged}
          onClick={() => onToggleFlag(q.id)}
        >
          <Flag size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="card question-card">
        <div className="question-meta small muted">
          <span>{quizName}</span>
          <span>
            {mode === 'exam' ? 'Exam' : 'Study'}
            {isMulti ? ' · Select all that apply' : q.type === 'true-false' ? ' · True / False' : ''}
          </span>
        </div>

        <h2 id="session-q-title" className="question-prompt">
          {q.prompt}
        </h2>

        <div className="choice-list" role={isMulti ? 'group' : 'radiogroup'} aria-label="Answer choices">
          {current.choices.map((c, ci) => {
            const selected = pickedSet.has(c.originalIndex);
            let stateClass = '';
            if (showStudyFeedback) {
              if (c.isCorrect) stateClass = 'is-correct';
              else if (selected) stateClass = 'is-wrong';
            } else if (selected) {
              stateClass = 'is-selected';
            }
            return (
              <button
                key={c.originalIndex}
                type="button"
                className={`choice-btn ${stateClass}`}
                disabled={isLocked}
                aria-pressed={selected}
                onClick={() => toggleChoice(c.originalIndex)}
              >
                <span className="choice-letter">{choiceLetter(ci)}</span>
                <span className="choice-text">{c.text}</span>
                {showStudyFeedback && c.isCorrect && <Check size={16} aria-hidden="true" />}
                {showStudyFeedback && selected && !c.isCorrect && <X size={16} aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        {mode === 'study' && isMulti && !showStudyFeedback && (
          <button
            type="button"
            className="primary-btn"
            disabled={picked.length === 0}
            onClick={() => setCheckedStudy((prev) => ({ ...prev, [q.id]: true }))}
          >
            Check answer
          </button>
        )}

        {showStudyFeedback && studyScore && (
          <div className={`feedback-box ${studyScore.isFullyCorrect ? 'is-correct' : 'is-wrong'}`} role="status">
            <strong>
              {studyScore.isFullyCorrect
                ? 'Correct!'
                : studyScore.points > 0
                  ? `Partially correct (${Math.round(studyScore.points * 100)}%)`
                  : 'Not quite.'}
            </strong>
            {q.explanation && <p>{q.explanation}</p>}
          </div>
        )}

        {mode === 'exam' && (
          <div className="exam-submit-row">
            {isLocked ? (
              <p className="small muted">Answer locked in.</p>
            ) : (
              <button
                type="button"
                className="primary-btn"
                disabled={picked.length === 0}
                onClick={lockExamAnswer}
              >
                {index === total - 1 ? 'Submit & see results' : 'Submit answer'}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="session-nav">
        <button
          type="button"
          className="secondary-btn"
          disabled={index === 0}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
        >
          <ChevronLeft size={16} aria-hidden="true" /> Prev
        </button>

        {index < total - 1 ? (
          <button
            type="button"
            className={mode === 'study' ? 'primary-btn' : 'secondary-btn'}
            onClick={() => setIndex((i) => Math.min(total - 1, i + 1))}
          >
            Next <ChevronRight size={16} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className="primary-btn"
            disabled={mode === 'exam' && !allExamLocked && picked.length === 0}
            onClick={() => {
              if (mode === 'exam' && !isLocked && picked.length > 0) {
                lockExamAnswer();
              } else {
                finishSession();
              }
            }}
          >
            Finish
          </button>
        )}
      </div>
    </section>
  );
}
