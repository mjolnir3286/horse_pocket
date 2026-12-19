import { useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Copy, FileUp } from 'lucide-react';
import { ModalSheet } from '@hp/shared';
import { NAME_MAX, type Bank, type Question } from '../lib/data';
import { AI_INSTRUCTIONS_PROMPT, parseBankJson, type SkippedQuestion } from '../lib/bankJson';

interface Props {
  open: boolean;
  banks: readonly Bank[];
  defaultBankId: string | null;
  onClose: () => void;
  onImport: (target: { bankId: string | null; newBankName: string; questions: Question[]; skipped: SkippedQuestion[] }) => void;
}

export default function ImportBankSheet({ open, banks, defaultBankId, onClose, onImport }: Props) {
  const [targetBankId, setTargetBankId] = useState<string>(defaultBankId ?? '__new__');
  const [newBankName, setNewBankName] = useState('');
  const [text, setText] = useState('');
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [skippedPreview, setSkippedPreview] = useState<SkippedQuestion[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const targetId = useId();
  const bankNameId = useId();
  const pasteId = useId();

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(AI_INSTRUCTIONS_PROMPT);
      setCopied('yes');
    } catch {
      setCopied('no');
    }
  };

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const content = await file.text();
      setText(content);
      setError(null);
      setSkippedPreview([]);
      const parsed = parseBankJson(content);
      if (parsed.ok && parsed.bankName && !newBankName.trim()) {
        setNewBankName(parsed.bankName);
      }
    } catch {
      setError("Couldn't read that file.");
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = parseBankJson(text);
    if (!res.ok) {
      setError(res.error);
      setSkippedPreview(res.skipped ?? []);
      return;
    }
    const isNew = targetBankId === '__new__';
    const resolvedName = (newBankName.trim() || res.bankName || 'Imported Bank').slice(0, NAME_MAX);
    onImport({
      bankId: isNew ? null : targetBankId,
      newBankName: resolvedName,
      questions: res.questions,
      skipped: res.skipped,
    });
    onClose();
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      kicker="Banks"
      title="Import"
      dismiss="cancel"
      showDismissButton={false}
    >
      <form className="leaf-form" onSubmit={handleSubmit}>
        <div className="import-tools">
          <button type="button" className="secondary-btn" onClick={() => void copyPrompt()}>
            <Copy size={16} aria-hidden="true" />
            {copied === 'yes' ? 'Instructions copied' : copied === 'no' ? 'Copy failed' : 'Copy AI instructions'}
          </button>
          <button type="button" className="secondary-btn" onClick={() => fileRef.current?.click()}>
            <FileUp size={16} aria-hidden="true" />
            Import
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="visually-hidden"
            onChange={(e) => void handleFile(e)}
          />
        </div>

        <label className="field-label" htmlFor={targetId}>
          Save into
        </label>
        <select
          id={targetId}
          className="field"
          value={targetBankId}
          onChange={(e) => setTargetBankId(e.target.value)}
        >
          <option value="__new__">New bank</option>
          {banks.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} ({b.questions.length})
            </option>
          ))}
        </select>

        {targetBankId === '__new__' && (
          <>
            <label className="field-label" htmlFor={bankNameId}>
              Bank name <span className="muted small">(optional—uses file name if set)</span>
            </label>
            <input
              id={bankNameId}
              type="text"
              className="field"
              maxLength={NAME_MAX}
              placeholder="e.g. Biology Chapter 4"
              value={newBankName}
              onChange={(e) => setNewBankName(e.target.value)}
            />
          </>
        )}

        <label className="field-label" htmlFor={pasteId}>
          Paste JSON
        </label>
        <textarea
          id={pasteId}
          className="field json-textarea"
          rows={7}
          placeholder='{"format":"leaf-bank","version":1,"questions":[...]}'
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
            setSkippedPreview([]);
          }}
        />

        {error && (
          <p className="text-danger small" role="alert">
            {error}
          </p>
        )}

        {skippedPreview.length > 0 && (
          <ul className="skip-list small muted">
            {skippedPreview.slice(0, 6).map((s) => (
              <li key={s.index}>
                Item #{s.index}: {s.reason}
              </li>
            ))}
          </ul>
        )}

        <div className="hp-form-actions">
          {text && (
            <button
              type="button"
              className="ghost-btn"
              onClick={() => {
                setText('');
                setError(null);
                setSkippedPreview([]);
              }}
            >
              Clear
            </button>
          )}
          <span className="hp-form-spacer" />
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary-btn" disabled={!text.trim()}>
            Save
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
