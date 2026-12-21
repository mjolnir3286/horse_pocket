import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Flag, Pause, Play, RotateCcw } from 'lucide-react';
import type { Question } from '../lib/data';
import { choiceLetter, prepareSessionQuestions, type SessionQuestion } from '../lib/quizEngine';

export type AutoAdvanceSeconds = 0 | 5 | 10;

interface Props {
  quizName: string;
  questions: readonly Question[];
  shuffle: boolean;
  initialAutoAdvance: AutoAdvanceSeconds;
  flaggedIds: ReadonlySet<string>;
  onToggleFlag: (questionId: string) => void;
  onFinishDeck: () => void;
  onExit: () => void;
}

const TIMER_OPTIONS: readonly { value: AutoAdvanceSeconds; label: string }[] = [
  { value: 0, label: 'Off' },
  { value: 5, label: '5s' },
  { value: 10, label: '10s' },
];

export default function FlashcardsView({
  quizName,
  questions,
  shuffle,
  initialAutoAdvance,
  flaggedIds,
  onToggleFlag,
  onFinishDeck,
  onExit,
}: Props) {
  const [cards, setCards] = useState<SessionQuestion[]>(() =>
    prepareSessionQuestions(questions, { shuffleQuestions: shuffle })
  );
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState<AutoAdvanceSeconds>(initialAutoAdvance);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(1); // 1 -> 0 countdown bar

  const remainingMsRef = useRef<number>(initialAutoAdvance * 1000);
  const lastTickRef = useRef<number>(0);

  const total = cards.length;
  const current = cards[index];

  const resetTimer = useCallback((seconds: AutoAdvanceSeconds) => {
    remainingMsRef.current = seconds * 1000;
    lastTickRef.current = performance.now();
    setProgress(1);
  }, []);

  const advanceOrFlip = useCallback(() => {
    if (!flipped) {
      setFlipped(true);
      resetTimer(autoAdvance);
      return;
    }
    if (index < total - 1) {
      setIndex((i) => i + 1);
      setFlipped(false);
      resetTimer(autoAdvance);
    } else {
      setDone(true);
      onFinishDeck();
    }
  }, [flipped, index, total, autoAdvance, resetTimer, onFinishDeck]);

  // Countdown bar & auto-advance loop
  useEffect(() => {
    if (done || autoAdvance === 0 || paused || !current) return;
    const durationMs = autoAdvance * 1000;
    if (remainingMsRef.current <= 0 || remainingMsRef.current > durationMs) {
      remainingMsRef.current = durationMs;
    }
    lastTickRef.current = performance.now();

    let rafId = 0;
    const tick = (now: number) => {
      const elapsed = now - lastTickRef.current;
      lastTickRef.current = now;
      remainingMsRef.current = Math.max(0, remainingMsRef.current - elapsed);
      setProgress(remainingMsRef.current / durationMs);
      if (remainingMsRef.current <= 0) {
        advanceOrFlip();
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [autoAdvance, paused, done, current, index, flipped, advanceOrFlip]);

  const handleTimerChange = (seconds: AutoAdvanceSeconds) => {
    setAutoAdvance(seconds);
    setPaused(false);
    resetTimer(seconds);
  };

  const goPrev = () => {
    if (index === 0) return;
    setIndex((i) => i - 1);
    setFlipped(false);
    resetTimer(autoAdvance);
  };

  const goNext = () => {
    if (index < total - 1) {
      setIndex((i) => i + 1);
      setFlipped(false);
      resetTimer(autoAdvance);
    } else {
      setDone(true);
      onFinishDeck();
    }
  };

  const restartDeck = () => {
    setCards(prepareSessionQuestions(questions, { shuffleQuestions: shuffle }));
    setIndex(0);
    setFlipped(false);
    setDone(false);
    setPaused(false);
    resetTimer(autoAdvance);
  };

  if (!current) {
    return (
      <section className="view session-view">
        <button type="button" className="ghost-btn icon-btn session-back" onClick={onExit} aria-label="Back" title="Back">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <p className="muted">No cards in this quiz.</p>
      </section>
    );
  }

  if (done) {
    return (
      <section className="view session-view" aria-labelledby="flashcards-done-title">
        <div className="session-top">
          <button type="button" className="ghost-btn icon-btn session-back" onClick={onExit} aria-label="Back to quizzes" title="Back to quizzes">
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <span className="mode-pill">Flashcards</span>
        </div>
        <div className="card score-summary-card">
          <p className="muted small">{quizName}</p>
          <h2 id="flashcards-done-title" className="view-title">
            Deck complete
          </h2>
          <p className="muted">
            Reviewed {total} {total === 1 ? 'card' : 'cards'}.
          </p>
          <div className="row-actions">
            <button type="button" className="primary-btn" onClick={restartDeck}>
              <RotateCcw size={16} aria-hidden="true" /> Flip again
            </button>
            <button type="button" className="secondary-btn" onClick={onExit}>
              Back to Quiz
            </button>
          </div>
        </div>
      </section>
    );
  }

  const q = current.question;
  const isFlagged = flaggedIds.has(q.id);
  const correctAnswers = q.correctIndices
    .map((idx) => q.choices[idx])
    .filter((text): text is string => Boolean(text));
  const showChoices = q.type === 'multiple-choice' || q.type === 'select-many';

  return (
    <section className="view session-view" aria-labelledby="flashcards-title">
      <div className="session-top">
        <button type="button" className="ghost-btn icon-btn session-back" onClick={onExit} aria-label="Exit to quizzes" title="Exit to quizzes">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <span id="flashcards-title" className="session-progress small muted">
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

      <div className="flashcard-controls">
        <div className="segmented" role="group" aria-label="Auto-advance timer">
          {TIMER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`segmented-btn ${autoAdvance === opt.value ? 'is-active' : ''}`}
              aria-pressed={autoAdvance === opt.value}
              onClick={() => handleTimerChange(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {autoAdvance > 0 && (
          <button
            type="button"
            className="secondary-btn pause-btn"
            aria-label={paused ? 'Resume auto-advance' : 'Pause auto-advance'}
            onClick={() => {
              if (paused) lastTickRef.current = performance.now();
              setPaused((p) => !p);
            }}
          >
            {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
            {paused ? 'Resume' : 'Pause'}
          </button>
        )}
      </div>

      <div
        className="flashcard-stage"
        role="button"
        tabIndex={0}
        aria-label={flipped ? 'Answer shown. Tap for next card.' : 'Question shown. Tap to flip.'}
        onClick={advanceOrFlip}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            advanceOrFlip();
          }
        }}
      >
        {autoAdvance > 0 && (
          <div className="countdown-track" aria-hidden="true">
            <div className="countdown-fill" style={{ transform: `scaleX(${Math.max(0, Math.min(1, progress))})` }} />
          </div>
        )}

        <div className={`flashcard-inner ${flipped ? 'is-flipped' : ''}`}>
          <div className={showChoices ? 'flashcard-face flashcard-front has-choices' : 'flashcard-face flashcard-front'}>
            <span className="card-kicker small muted">Question</span>
            <p className="flashcard-text">{q.prompt}</p>
            {showChoices && (
              <ul className="flashcard-choices" aria-label="Answer options">
                {current.choices.map((choice, ci) => (
                  <li key={choice.originalIndex} className="flashcard-choice">
                    <span className="choice-letter">{choiceLetter(ci)}</span>
                    <span className="flashcard-choice-text">{choice.text}</span>
                  </li>
                ))}
              </ul>
            )}
            <span className="small muted flashcard-hint">Tap to flip</span>
          </div>
          <div className={showChoices ? 'flashcard-face flashcard-back has-choices' : 'flashcard-face flashcard-back'}>
            <span className="card-kicker small muted">Answer</span>
            <ul className="flashcard-answers">
              {correctAnswers.map((ans, i) => (
                <li key={i}>{ans}</li>
              ))}
            </ul>
            {q.explanation && <p className="explanation-box small">{q.explanation}</p>}
            <span className="small muted flashcard-hint">
              {index < total - 1 ? 'Tap for next card' : 'Tap to finish'}
            </span>
          </div>
        </div>
      </div>

      <div className="session-nav">
        <button type="button" className="secondary-btn" disabled={index === 0} onClick={goPrev}>
          <ChevronLeft size={16} aria-hidden="true" /> Prev
        </button>
        <button type="button" className="secondary-btn" onClick={() => { setFlipped((f) => !f); resetTimer(autoAdvance); }}>
          Flip
        </button>
        <button type="button" className="primary-btn" onClick={goNext}>
          {index < total - 1 ? 'Next' : 'Finish'} <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
