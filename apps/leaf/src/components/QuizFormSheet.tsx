import { useId, useMemo, useState, type FormEvent } from 'react';
import { FullScreenView, TrashDeleteButton } from '@hp/shared';
import {
  NAME_MAX,
  newId,
  questionsInBanks,
  type Bank,
  type QuestionStats,
  type Quiz,
  type QuizSelectionMode,
  type SelectManyScoring,
} from '../lib/data';
import { drawMostMissedQuestionIds, drawRandomQuestionIds } from '../lib/quizEngine';

interface Props {
  open: boolean;
  banks: readonly Bank[];
  initial: Quiz | null;
  questionStats: QuestionStats;
  onClose: () => void;
  onSave: (quiz: Quiz) => void;
  onDelete?: (quizId: string) => void;
}

export default function QuizFormSheet({ open, banks, initial, questionStats, onClose, onSave, onDelete }: Props) {
  const isEditing = initial !== null;
  const [name, setName] = useState(initial?.name ?? '');
  const [bankIds, setBankIds] = useState<string[]>(
    initial ? [...initial.bankIds] : banks.length > 0 ? [banks[0].id] : []
  );
  const [selectionMode, setSelectionMode] = useState<QuizSelectionMode>(
    initial?.selectionMode ?? 'random'
  );
  const [questionCount, setQuestionCount] = useState<number>(initial?.questionCount ?? 10);
  const [pickedIds, setPickedIds] = useState<string[]>(initial ? [...initial.questionIds] : []);
  const [selectManyScoring, setSelectManyScoring] = useState<SelectManyScoring>(
    initial?.selectManyScoring ?? 'all-or-nothing'
  );
  const [error, setError] = useState<string | null>(null);

  const nameId = useId();
  const countId = useId();
  const formId = useId();

  const availableQuestions = useMemo(() => questionsInBanks(bankIds, banks), [bankIds, banks]);
  const maxAvailable = availableQuestions.length;

  const toggleBank = (id: string) => {
    setError(null);
    setBankIds((prev) => (prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id]));
  };

  const toggleQuestion = (id: string) => {
    setError(null);
    setPickedIds((prev) => (prev.includes(id) ? prev.filter((q) => q !== id) : [...prev, id]));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim().slice(0, NAME_MAX);
    if (!trimmed) {
      setError('Enter a quiz name.');
      return;
    }
    if (bankIds.length === 0) {
      setError('Pick at least one bank.');
      return;
    }
    if (maxAvailable === 0) {
      setError('Selected banks have no questions yet.');
      return;
    }

    const availableIdSet = new Set(availableQuestions.map((q) => q.id));
    let finalIds: string[];
    let finalCount: number;

    if (selectionMode === 'manual') {
      finalIds = pickedIds.filter((id) => availableIdSet.has(id));
      if (finalIds.length === 0) {
        setError('Pick at least one question.');
        return;
      }
      finalCount = finalIds.length;
    } else if (selectionMode === 'most-missed') {
      finalCount = Math.max(1, Math.min(maxAvailable, Math.floor(questionCount) || 1));
      finalIds = drawMostMissedQuestionIds(
        availableQuestions.map((q) => q.id),
        questionStats,
        finalCount
      );
      if (finalIds.length === 0) {
        setError('No missed questions yet.');
        return;
      }
    } else {
      finalCount = Math.max(1, Math.min(maxAvailable, Math.floor(questionCount) || 1));
      const keepExisting =
        isEditing &&
        initial.selectionMode === 'random' &&
        initial.questionCount === finalCount &&
        initial.bankIds.length === bankIds.length &&
        initial.bankIds.every((id) => bankIds.includes(id)) &&
        initial.questionIds.every((id) => availableIdSet.has(id)) &&
        initial.questionIds.length === finalCount;
      finalIds = keepExisting
        ? initial.questionIds
        : drawRandomQuestionIds(
            availableQuestions.map((q) => q.id),
            finalCount
          );
    }

    const now = new Date().toISOString();
    onSave({
      id: initial?.id ?? newId('quiz'),
      name: trimmed,
      bankIds,
      selectionMode,
      questionCount: finalCount,
      questionIds: finalIds,
      selectManyScoring,
      createdAt: initial?.createdAt ?? now,
      updatedAt: now,
    });
    onClose();
  };

  return (
    <FullScreenView
      open={open}
      onClose={onClose}
      kicker={isEditing ? 'Quiz' : 'New'}
      title={isEditing ? 'Edit quiz' : 'New quiz'}
      className="quiz-form-view"
      footer={
        <div className="hp-form-actions">
          {isEditing && onDelete && (
            <TrashDeleteButton
              label="Delete quiz"
              onClick={() => {
                onDelete(initial.id);
                onClose();
              }}
            />
          )}
          <span className="hp-form-spacer" />
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form={formId} className="primary-btn">
            Save
          </button>
        </div>
      }
    >
      <form id={formId} className="leaf-form" onSubmit={handleSubmit}>
        <label className="field-label" htmlFor={nameId}>
          Name
        </label>
        <input
          id={nameId}
          type="text"
          className="field"
          maxLength={NAME_MAX}
          placeholder="e.g. Chapter 4 Review"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
        />

        <span className="field-label">Banks</span>
        <div className="check-list">
          {banks.map((bank) => {
            const checked = bankIds.includes(bank.id);
            return (
              <label key={bank.id} className="check-row">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleBank(bank.id)}
                />
                <span className="check-row-name">{bank.name}</span>
                <span className="muted small">{bank.questions.length} Q</span>
              </label>
            );
          })}
        </div>

        <span className="field-label">Questions</span>
        <div className="segmented" role="group" aria-label="Question selection">
          <button
            type="button"
            className={`segmented-btn ${selectionMode === 'random' ? 'is-active' : ''}`}
            aria-pressed={selectionMode === 'random'}
            onClick={() => setSelectionMode('random')}
          >
            Random draw
          </button>
          <button
            type="button"
            className={`segmented-btn ${selectionMode === 'most-missed' ? 'is-active' : ''}`}
            aria-pressed={selectionMode === 'most-missed'}
            onClick={() => setSelectionMode('most-missed')}
          >
            Most missed
          </button>
          <button
            type="button"
            className={`segmented-btn ${selectionMode === 'manual' ? 'is-active' : ''}`}
            aria-pressed={selectionMode === 'manual'}
            onClick={() => setSelectionMode('manual')}
          >
            Hand-pick
          </button>
        </div>

        {selectionMode !== 'manual' ? (
          <div className="inline-field">
            <label htmlFor={countId} className="small muted">
              Question count (max {maxAvailable})
            </label>
            <input
              id={countId}
              type="number"
              className="field count-input"
              min={1}
              max={Math.max(1, maxAvailable)}
              value={Math.min(questionCount, Math.max(1, maxAvailable))}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
            />
          </div>
        ) : (
          <div className="pick-questions-list">
            {availableQuestions.length === 0 ? (
              <p className="muted small">Pick a bank with questions first.</p>
            ) : (
              availableQuestions.map((q) => (
                <label key={q.id} className="check-row">
                  <input
                    type="checkbox"
                    checked={pickedIds.includes(q.id)}
                    onChange={() => toggleQuestion(q.id)}
                  />
                  <span className="check-row-name">{q.prompt}</span>
                </label>
              ))
            )}
          </div>
        )}

        <span className="field-label">Select-many scoring</span>
        <div className="segmented" role="group" aria-label="Select-many scoring">
          <button
            type="button"
            className={`segmented-btn ${selectManyScoring === 'all-or-nothing' ? 'is-active' : ''}`}
            aria-pressed={selectManyScoring === 'all-or-nothing'}
            onClick={() => setSelectManyScoring('all-or-nothing')}
          >
            All or nothing
          </button>
          <button
            type="button"
            className={`segmented-btn ${selectManyScoring === 'partial' ? 'is-active' : ''}`}
            aria-pressed={selectManyScoring === 'partial'}
            onClick={() => setSelectManyScoring('partial')}
          >
            Partial credit
          </button>
        </div>

        {error && (
          <p className="text-danger small" role="alert">
            {error}
          </p>
        )}

      </form>
    </FullScreenView>
  );
}
