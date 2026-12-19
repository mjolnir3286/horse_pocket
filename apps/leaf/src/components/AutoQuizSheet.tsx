import { useId, useState, type FormEvent } from 'react';
import { ModalSheet } from '@hp/shared';
import {
  NAME_MAX,
  newId,
  questionsInBanks,
  type Bank,
  type QuestionStats,
  type Quiz,
} from '../lib/data';
import { drawMostMissedQuestionIds, drawRandomQuestionIds } from '../lib/quizEngine';

export type AutoQuizKind = 'most-missed' | 'random';

interface Props {
  open: boolean;
  banks: readonly Bank[];
  questionStats: QuestionStats;
  onClose: () => void;
  onCustom: () => void;
  onCreate: (quiz: Quiz) => void;
}

function autoQuizName(kind: AutoQuizKind, bankIds: readonly string[], banks: readonly Bank[]): string {
  const base = kind === 'most-missed' ? 'Most Missed' : 'Random';
  if (bankIds.length === 1) {
    const bank = banks.find((b) => b.id === bankIds[0]);
    if (bank) return (base + ' · ' + bank.name).slice(0, NAME_MAX);
  }
  return kind === 'most-missed' ? 'Most Missed' : 'Random Mix';
}

export default function AutoQuizSheet({ open, banks, questionStats, onClose, onCustom, onCreate }: Props) {
  const [kind, setKind] = useState<AutoQuizKind | null>(null);
  const [bankIds, setBankIds] = useState<string[]>(() => banks.map((b) => b.id));
  const [questionCount, setQuestionCount] = useState(10);
  const [error, setError] = useState<string | null>(null);
  const countId = useId();

  const available = questionsInBanks(bankIds, banks);
  const maxAvailable = available.length;

  const toggleBank = (id: string) => {
    setError(null);
    setBankIds((prev) => (prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id]));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!kind) return;
    if (bankIds.length === 0) {
      setError('Pick at least one bank.');
      return;
    }
    if (maxAvailable === 0) {
      setError('Selected banks have no questions yet.');
      return;
    }
    const count = Math.max(1, Math.min(maxAvailable, Math.floor(questionCount) || 1));
    const ids = available.map((q) => q.id);
    const questionIds =
      kind === 'most-missed'
        ? drawMostMissedQuestionIds(ids, questionStats, count)
        : drawRandomQuestionIds(ids, count);
    if (questionIds.length === 0) {
      setError('No missed questions yet.');
      return;
    }
    const now = new Date().toISOString();
    onCreate({
      id: newId('quiz'),
      name: autoQuizName(kind, bankIds, banks),
      bankIds: [...bankIds],
      selectionMode: kind,
      questionCount: count,
      questionIds,
      selectManyScoring: 'all-or-nothing',
      createdAt: now,
      updatedAt: now,
    });
    onClose();
  };

  if (kind === null) {
    return (
      <ModalSheet open={open} onClose={onClose} kicker="Quiz" title="New quiz" dismiss="close">
        <div className="chooser-list">
          <button type="button" className="chooser-option" onClick={() => setKind('most-missed')}>
            <strong>Auto: Most Missed</strong>
            <span className="small muted">Questions you miss most often</span>
          </button>
          <button type="button" className="chooser-option" onClick={() => setKind('random')}>
            <strong>Auto: Random</strong>
            <span className="small muted">A random mix of questions</span>
          </button>
          <button type="button" className="chooser-option" onClick={onCustom}>
            <strong>Custom</strong>
            <span className="small muted">Choose banks, questions, and scoring</span>
          </button>
        </div>
      </ModalSheet>
    );
  }

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      kicker="New quiz"
      title={kind === 'most-missed' ? 'Auto: Most Missed' : 'Auto: Random'}
      dismiss="cancel"
      showDismissButton={false}
    >
      <form className="leaf-form" onSubmit={handleSubmit}>
        <span className="field-label">Banks</span>
        <div className="check-list">
          {banks.map((bank) => (
            <label key={bank.id} className="check-row">
              <input type="checkbox" checked={bankIds.includes(bank.id)} onChange={() => toggleBank(bank.id)} />
              <span className="check-row-name">{bank.name}</span>
              <span className="muted small">{bank.questions.length} Q</span>
            </label>
          ))}
        </div>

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

        {error && (
          <p className="text-danger small" role="alert">
            {error}
          </p>
        )}

        <div className="hp-form-actions">
          <button type="button" className="secondary-btn" onClick={() => setKind(null)}>
            Back
          </button>
          <span className="hp-form-spacer" />
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary-btn">
            Create
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
