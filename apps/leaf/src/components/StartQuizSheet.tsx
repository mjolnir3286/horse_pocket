import { useState } from 'react';
import { BookOpen, ClipboardCheck, Layers } from 'lucide-react';
import { ModalSheet } from '@hp/shared';
import type { Quiz, SessionMode } from '../lib/data';
import type { AutoAdvanceSeconds } from './FlashcardsView';

interface Props {
  open: boolean;
  quiz: Quiz | null;
  questionCount: number;
  onClose: () => void;
  onStart: (options: {
    mode: SessionMode;
    flashcardTimer: AutoAdvanceSeconds;
    flashcardShuffle: boolean;
  }) => void;
}

const TIMER_OPTIONS: readonly { value: AutoAdvanceSeconds; label: string }[] = [
  { value: 0, label: 'Off' },
  { value: 5, label: '5s' },
  { value: 10, label: '10s' },
];

export default function StartQuizSheet({ open, quiz, questionCount, onClose, onStart }: Props) {
  const [mode, setMode] = useState<SessionMode>('study');
  const [flashcardTimer, setFlashcardTimer] = useState<AutoAdvanceSeconds>(0);
  const [flashcardShuffle, setFlashcardShuffle] = useState(true);

  if (!quiz) return null;

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      kicker={`${questionCount} ${questionCount === 1 ? 'question' : 'questions'}`}
      title={quiz.name}
      dismiss="cancel"
      showDismissButton={false}
    >
      <div className="leaf-form">
        <div className="mode-grid" role="radiogroup" aria-label="Quiz mode">
          <button
            type="button"
            className={`mode-card ${mode === 'study' ? 'is-active' : ''}`}
            aria-pressed={mode === 'study'}
            onClick={() => setMode('study')}
          >
            <BookOpen size={20} aria-hidden="true" />
            <strong>Study</strong>
            <span className="small muted">Answers as you go</span>
          </button>

          <button
            type="button"
            className={`mode-card ${mode === 'exam' ? 'is-active' : ''}`}
            aria-pressed={mode === 'exam'}
            onClick={() => setMode('exam')}
          >
            <ClipboardCheck size={20} aria-hidden="true" />
            <strong>Exam</strong>
            <span className="small muted">Score at the end</span>
          </button>

          <button
            type="button"
            className={`mode-card ${mode === 'flashcards' ? 'is-active' : ''}`}
            aria-pressed={mode === 'flashcards'}
            onClick={() => setMode('flashcards')}
          >
            <Layers size={20} aria-hidden="true" />
            <strong>Flashcards</strong>
            <span className="small muted">Flip, no grading</span>
          </button>
        </div>

        {mode === 'flashcards' ? (
          <div className="mode-options">
            <span className="field-label">Auto-advance</span>
            <div className="segmented" role="group" aria-label="Auto-advance timer">
              {TIMER_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`segmented-btn ${flashcardTimer === opt.value ? 'is-active' : ''}`}
                  aria-pressed={flashcardTimer === opt.value}
                  onClick={() => setFlashcardTimer(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <label className="subtle-check">
              <input
                type="checkbox"
                checked={flashcardShuffle}
                onChange={(e) => setFlashcardShuffle(e.target.checked)}
              />
              <span>Shuffle cards</span>
            </label>
          </div>
        ) : (
          <p className="small muted">
            Select-many scoring:{' '}
            <strong>{quiz.selectManyScoring === 'partial' ? 'Partial credit' : 'All or nothing'}</strong>
          </p>
        )}

        <div className="hp-form-actions">
          <span className="hp-form-spacer" />
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="primary-btn"
            disabled={questionCount === 0}
            onClick={() => {
              onStart({ mode, flashcardTimer, flashcardShuffle });
              onClose();
            }}
          >
            Start
          </button>
        </div>
      </div>
    </ModalSheet>
  );
}
