import { useId, useState, type FormEvent } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { FullScreenView, TrashDeleteButton } from '@hp/shared';
import {
  CHOICE_MAX,
  EXPLANATION_MAX,
  MAX_CHOICES,
  MIN_CHOICES,
  PROMPT_MAX,
  newId,
  type Question,
  type QuestionType,
} from '../lib/data';
import { choiceLetter, detectAnswerOrderMode } from '../lib/quizEngine';

interface Props {
  open: boolean;
  bankName: string;
  initial: Question | null;
  onClose: () => void;
  onSave: (question: Question, addAnother: boolean) => void;
  onDelete?: (questionId: string) => void;
}

const QUESTION_TYPES: readonly { value: QuestionType; label: string }[] = [
  { value: 'multiple-choice', label: 'Multiple choice' },
  { value: 'select-many', label: 'Select many' },
  { value: 'true-false', label: 'True / False' },
];

function emptyChoices(type: QuestionType): string[] {
  return type === 'true-false' ? ['True', 'False'] : ['', '', '', ''];
}

export default function QuestionFormSheet({ open, bankName, initial, onClose, onSave, onDelete }: Props) {
  const isEditing = initial !== null;
  const [type, setType] = useState<QuestionType>(initial?.type ?? 'multiple-choice');
  const [prompt, setPrompt] = useState(initial?.prompt ?? '');
  // Separate drafts per answer layout so switching question type never wipes entered answers.
  const initialIsTf = initial?.type === 'true-false';
  const [listChoices, setListChoices] = useState<string[]>(
    initial && !initialIsTf ? [...initial.choices] : emptyChoices('multiple-choice')
  );
  const [listCorrect, setListCorrect] = useState<number[]>(initial && !initialIsTf ? [...initial.correctIndices] : [0]);
  const [tfCorrect, setTfCorrect] = useState<number>(initialIsTf && initial.correctIndices[0] === 1 ? 1 : 0);
  // Which checked list answer shows as correct while the type is Multiple choice.
  const [singleCorrect, setSingleCorrect] = useState<number>(initial && !initialIsTf ? initial.correctIndices[0] ?? 0 : 0);
  const [explanation, setExplanation] = useState(initial?.explanation ?? '');
  const [keepAnswerOrder, setKeepAnswerOrder] = useState(initial?.keepAnswerOrder ?? false);
  const [clearFlag, setClearFlag] = useState(Boolean(initial?.flagged));
  const [error, setError] = useState<string | null>(null);

  const promptId = useId();
  const explanationId = useId();
  const formId = useId();

  const isTf = type === 'true-false';
  const choices = isTf ? ['True', 'False'] : listChoices;
  const setChoices = setListChoices;
  // Answers shown as marked for the current type.
  const correctIndices = isTf
    ? [tfCorrect]
    : type === 'multiple-choice'
      ? listCorrect.length > 0
        ? [listCorrect.includes(singleCorrect) ? singleCorrect : listCorrect[0]]
        : []
      : listCorrect;
  const resetForAnother = () => {
    setPrompt('');
    setListChoices(emptyChoices('multiple-choice'));
    setListCorrect([0]);
    setSingleCorrect(0);
    setTfCorrect(0);
    setExplanation('');
    setKeepAnswerOrder(false);
    setClearFlag(false);
    setError(null);
  };

  const handleTypeChange = (nextType: QuestionType) => {
    setType(nextType);
    setError(null);
    if (type === 'select-many' && nextType === 'multiple-choice' && !listCorrect.includes(singleCorrect)) {
      setSingleCorrect(listCorrect[0] ?? 0);
    }
  };

  const toggleCorrect = (idx: number) => {
    setError(null);
    if (type === 'select-many') {
      setListCorrect((prev) =>
        prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx].sort((a, b) => a - b)
      );
    } else if (type === 'multiple-choice') {
      // Keep the other Select many checks so switching back restores them.
      setListCorrect((prev) => (prev.includes(idx) ? prev : [...prev, idx].sort((a, b) => a - b)));
      setSingleCorrect(idx);
    } else {
      setTfCorrect(idx === 1 ? 1 : 0);
    }
  };

  const updateChoice = (idx: number, value: string) => {
    setChoices((prev) => prev.map((c, i) => (i === idx ? value : c)));
    setError(null);
  };

  const addChoiceRow = () => {
    if (choices.length >= MAX_CHOICES) return;
    setChoices((prev) => [...prev, '']);
  };

  const removeChoiceRow = (idx: number) => {
    if (choices.length <= MIN_CHOICES) return;
    setChoices((prev) => prev.filter((_, i) => i !== idx));
    setListCorrect((prev) =>
      prev
        .filter((i) => i !== idx)
        .map((i) => (i > idx ? i - 1 : i))
    );
    setSingleCorrect((prev) => (prev === idx ? 0 : prev > idx ? prev - 1 : prev));
  };

  const buildQuestion = (): Question | null => {
    const trimmedPrompt = prompt.trim().slice(0, PROMPT_MAX);
    if (!trimmedPrompt) {
      setError('Enter a question.');
      return null;
    }

    if (type === 'true-false') {
      const correctIdx = correctIndices[0] === 1 ? 1 : 0;
      return {
        id: initial?.id ?? newId('q'),
        type: 'true-false',
        prompt: trimmedPrompt,
        choices: ['True', 'False'],
        correctIndices: [correctIdx],
        explanation: explanation.trim().slice(0, EXPLANATION_MAX),
        keepAnswerOrder: false,
        flagged: initial?.flagged ? !clearFlag : false,
      };
    }

    const mapped: { text: string; wasCorrect: boolean }[] = [];
    const correctSet = new Set(correctIndices);
    choices.forEach((raw, idx) => {
      const text = raw.trim().slice(0, CHOICE_MAX);
      if (text) mapped.push({ text, wasCorrect: correctSet.has(idx) });
    });

    if (mapped.length < MIN_CHOICES) {
      setError('Add at least 2 answers.');
      return null;
    }

    const nextCorrect = mapped
      .map((m, idx) => (m.wasCorrect ? idx : -1))
      .filter((idx) => idx >= 0);

    if (nextCorrect.length === 0) {
      setError('Mark at least one correct answer.');
      return null;
    }

    return {
      id: initial?.id ?? newId('q'),
      type: type === 'select-many' ? 'select-many' : 'multiple-choice',
      prompt: trimmedPrompt,
      choices: mapped.map((m) => m.text),
      correctIndices: type === 'select-many' ? nextCorrect : [nextCorrect[0]],
      explanation: explanation.trim().slice(0, EXPLANATION_MAX),
      keepAnswerOrder,
      flagged: initial?.flagged ? !clearFlag : false,
    };
  };

  const submit = (addAnother: boolean) => {
    const q = buildQuestion();
    if (!q) return;
    onSave(q, addAnother);
    if (addAnother) {
      resetForAnother();
    } else {
      onClose();
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit(false);
  };

  const autoOrderMode = detectAnswerOrderMode({
    type,
    choices,
    keepAnswerOrder: false,
  });

  return (
    <FullScreenView
      open={open}
      onClose={onClose}
      kicker={bankName}
      title={isEditing ? 'Edit question' : 'Add question'}
      className="question-form-view"
      footer={
        <div className="hp-form-actions">
          {isEditing && onDelete && (
            <TrashDeleteButton
              label="Delete question"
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
          {!isEditing && (
            <button type="button" className="secondary-btn" onClick={() => submit(true)}>
              Save &amp; add
            </button>
          )}
          <button type="submit" form={formId} className="primary-btn">
            Save
          </button>
        </div>
      }
    >
      <form id={formId} className="leaf-form" onSubmit={handleSubmit}>
        <div className="segmented" role="group" aria-label="Question type">
          {QUESTION_TYPES.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`segmented-btn ${type === opt.value ? 'is-active' : ''}`}
              aria-pressed={type === opt.value}
              onClick={() => handleTypeChange(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <label className="field-label" htmlFor={promptId}>
          Question
        </label>
        <textarea
          id={promptId}
          className="field"
          rows={3}
          maxLength={PROMPT_MAX}
          placeholder="Type the question…"
          value={prompt}
          onChange={(e) => {
            setPrompt(e.target.value);
            setError(null);
          }}
        />

        <div className="field-label-row">
          <span className="field-label">
            Answers <span className="muted small">(tap check to mark correct)</span>
          </span>
          {type !== 'true-false' && choices.length < MAX_CHOICES && (
            <button type="button" className="ghost-btn small-btn" onClick={addChoiceRow}>
              <Plus size={15} aria-hidden="true" /> Add choice
            </button>
          )}
        </div>

        <div className="choice-editor-list">
          {choices.map((text, idx) => {
            const isCorrect = correctIndices.includes(idx);
            return (
              <div key={idx} className="choice-editor-row">
                <button
                  type="button"
                  className={`correct-toggle ${isCorrect ? 'is-correct' : ''}`}
                  aria-label={`Mark choice ${choiceLetter(idx)} as correct`}
                  aria-pressed={isCorrect}
                  onClick={() => toggleCorrect(idx)}
                >
                  <Check size={16} aria-hidden="true" />
                </button>
                <input
                  type="text"
                  className="field"
                  maxLength={CHOICE_MAX}
                  readOnly={type === 'true-false'}
                  placeholder={`Choice ${choiceLetter(idx)}`}
                  value={text}
                  onChange={(e) => updateChoice(idx, e.target.value)}
                  aria-label={`Choice ${choiceLetter(idx)}`}
                />
                {type !== 'true-false' && choices.length > MIN_CHOICES && (
                  <button
                    type="button"
                    className="ghost-btn icon-btn"
                    aria-label={`Remove choice ${choiceLetter(idx)}`}
                    onClick={() => removeChoiceRow(idx)}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <label className="field-label" htmlFor={explanationId}>
          Explanation <span className="muted small">(optional)</span>
        </label>
        <textarea
          id={explanationId}
          className="field"
          rows={2}
          maxLength={EXPLANATION_MAX}
          placeholder="Why is this the answer?"
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
        />

        {type !== 'true-false' && (
          <label className="subtle-check">
            <input
              type="checkbox"
              checked={keepAnswerOrder}
              onChange={(e) => setKeepAnswerOrder(e.target.checked)}
            />
            <span>
              Keep answer order
              {autoOrderMode !== 'shuffle' && (
                <span className="muted small"> (auto-detected)</span>
              )}
            </span>
          </label>
        )}

        {initial?.flagged && (
          <label className="subtle-check">
            <input
              type="checkbox"
              checked={clearFlag}
              onChange={(e) => setClearFlag(e.target.checked)}
            />
            <span>Clear review flag on save</span>
          </label>
        )}

        {error && (
          <p className="text-danger small" role="alert">
            {error}
          </p>
        )}

      </form>
    </FullScreenView>
  );
}
