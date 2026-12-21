import { useId, useRef, useState, type ChangeEvent } from 'react';
import { Copy, FileUp } from 'lucide-react';
import { ModalSheet } from '@hp/shared';
import { MAX_ROWS, newId, type AppData } from '../lib/data';
import { formatCurrency } from '../lib/money';
import {
  MAX_IMPORT_JSON_BYTES,
  aiPrompt,
  applyImport,
  buildReview,
  countSelected,
  defaultReviewState,
  parseImportJson,
  type ImportMode,
  type ImportSection,
  type MatchChoice,
  type ParsedImport,
  type ReviewRow,
  type ReviewState,
} from '../lib/aiImport';

interface Props {
  data: AppData;
  onClose: () => void;
  onImport: (changes: Partial<AppData>, message: string) => void;
  /** Small label above the title: the tab the Import was opened from. */
  kicker: string;
}

const MODES: readonly { value: ImportMode; label: string }[] = [
  { value: 'statement', label: 'Account statement' },
  { value: 'paystub', label: 'Pay stub' },
];

const SECTIONS: readonly { key: ImportSection; label: string }[] = [
  { key: 'income', label: 'Income' },
  { key: 'taxes', label: 'Taxes' },
  { key: 'expenses', label: 'Expenses' },
];

const MATCH_CHOICES: readonly { value: MatchChoice; label: string }[] = [
  { value: 'skip', label: 'Skip' },
  { value: 'update', label: 'Update existing' },
  { value: 'add', label: 'Add as new' },
];

const items = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;

/**
 * Import sheet (#59): copy AI instructions for a statement or pay stub, paste the JSON it
 * returns or import a .json file, then review and choose rows. The pasted JSON is kept only in this component's state and
 * is gone when the sheet closes.
 */
export default function ImportSheet({ data, onClose, onImport, kicker }: Props) {
  const [mode, setMode] = useState<ImportMode>('statement');
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedImport | null>(null);
  const [review, setReview] = useState<ReviewRow[]>([]);
  const [states, setStates] = useState<Record<string, ReviewState>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const pasteId = useId();
  const privacyId = useId();

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(aiPrompt(mode));
      setCopied('yes');
    } catch {
      setCopied('no');
    }
  };

  const readJson = (json: string) => {
    const result = parseImportJson(json, data.timeframe);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const rows = buildReview(result.result, data, formatCurrency);
    setError(null);
    setParsed(result.result);
    setReview(rows);
    setStates(Object.fromEntries(rows.map((row) => [row.key, defaultReviewState(row)])));
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_IMPORT_JSON_BYTES) {
      setError("Couldn't read that JSON. It is too large.");
      return;
    }
    try {
      const content = await file.text();
      setText(content);
      readJson(content);
    } catch {
      setError("Couldn't read that JSON. The file couldn't be read.");
    }
  };

  const clear = () => {
    setText('');
    setError(null);
  };

  const back = () => {
    setParsed(null);
    setReview([]);
    setStates({});
  };

  const setState = (key: string, state: ReviewState) => setStates((current) => ({ ...current, [key]: state }));

  const selected = countSelected(review, states);

  const confirm = () => {
    if (!parsed || selected === 0) return;
    const outcome = applyImport(data, parsed, review, states, newId);
    const parts: string[] = [];
    if (outcome.added) parts.push(`Added ${items(outcome.added)}`);
    if (outcome.updated) parts.push(`updated ${outcome.updated}`);
    let message = parts.length ? `${parts.join(', ')}.` : 'Nothing imported.';
    if (outcome.dropped) message += ` ${items(outcome.dropped)} left out (limit of ${MAX_ROWS} per list).`;
    onImport(outcome.changes, message);
  };

  const reviewing = parsed !== null;

  return (
    <ModalSheet open onClose={onClose} kicker={kicker} title="Import" showDismissButton={false} dismissStyle="x" className="import-sheet">
      {!reviewing ? (
        <>
          <div className="seg import-modes" role="group" aria-label="What to import">
            {MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                className={mode === m.value ? 'on' : ''}
                aria-pressed={mode === m.value}
                onClick={() => {
                  setMode(m.value);
                  setCopied(null);
                }}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="import-copy">
            <button type="button" className="secondary-btn" aria-describedby={privacyId} onClick={() => void copyPrompt()}>
              <Copy size={15} aria-hidden="true" />
              {copied === 'yes' ? 'Copied' : 'Copy AI instructions'}
            </button>
            <p id={privacyId} className="muted small">
              Pasting a {mode === 'paystub' ? 'pay stub' : 'statement'} into an AI sends it to that AI service. Black out personal details and account numbers first.
            </p>
            {copied === 'no' && <p className="import-error small" role="status">Couldn't copy. Try again.</p>}
            <span className="visually-hidden" role="status" aria-live="polite">
              {copied === 'yes' ? 'Copied' : ''}
            </span>
          </div>

          <div className="import-paste">
            <label htmlFor={pasteId} className="field-label">
              Paste the JSON from your AI
            </label>
            <textarea
              id={pasteId}
              className="import-textarea"
              rows={6}
              spellCheck={false}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setError(null);
              }}
            />
            <div className="import-paste-actions">
              <button type="button" className="secondary-btn" onClick={() => fileRef.current?.click()}>
                <FileUp size={15} aria-hidden="true" />
                Import
              </button>
              <button type="button" className="secondary-btn" disabled={!text && !error} onClick={clear}>
                Clear
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="visually-hidden"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => void onFile(e)}
              />
            </div>
            {error && (
              <p className="import-error small" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="hp-form-actions">
            <button type="button" className="secondary-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="primary-btn" disabled={!text.trim()} onClick={() => readJson(text)}>
              Review
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="muted small">Choose what to import. Nothing changes until you import.</p>
          {(parsed.skipped > 0 || parsed.overLimit > 0) && (
            <p className="import-note small" role="status">
              {parsed.skipped > 0 && `Skipped ${parsed.skipped} ${parsed.skipped === 1 ? 'row' : 'rows'} that couldn't be read. `}
              {parsed.overLimit > 0 && `Left out ${items(parsed.overLimit)} over the limit of ${MAX_ROWS} per list.`}
            </p>
          )}
          {SECTIONS.map(({ key, label }) => {
            const rows = review.filter((row) => row.section === key);
            if (rows.length === 0) return null;
            return (
              <section key={key} className="import-section" aria-labelledby={`import-${key}`}>
                <h3 id={`import-${key}`} className="import-section-title">
                  {label}
                </h3>
                <ul className="import-list">
                  {rows.map((row) => {
                    const state = states[row.key] ?? defaultReviewState(row);
                    return (
                      <li key={row.key} className="import-row">
                        <div className="import-row-main">
                          {state.kind === 'new' ? (
                            <label className="import-check">
                              <input type="checkbox" checked={state.add} onChange={(e) => setState(row.key, { kind: 'new', add: e.target.checked })} />
                              <span className="import-name">{row.name}</span>
                            </label>
                          ) : (
                            <span className="import-name">{row.name}</span>
                          )}
                          <span className="muted small">{row.detail}</span>
                          <div className="import-badges">
                            {row.flagged && <span className="import-badge import-badge-flag">Likely transfer / card payment</span>}
                            {row.match && <span className="import-badge">Matches existing ({row.match.label})</span>}
                          </div>
                          {row.note && <span className="muted small">{row.note}</span>}
                        </div>
                        {state.kind === 'match' && (
                          <div className="seg import-choice" role="group" aria-label={`What to do with ${row.name}`}>
                            {MATCH_CHOICES.map((c) => (
                              <button
                                key={c.value}
                                type="button"
                                className={state.choice === c.value ? 'on' : ''}
                                aria-pressed={state.choice === c.value}
                                onClick={() => setState(row.key, { kind: 'match', choice: c.value })}
                              >
                                {c.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}

          <div className="hp-form-actions">
            <button type="button" className="secondary-btn" onClick={back}>
              Back
            </button>
            <span className="hp-form-spacer" />
            <button type="button" className="secondary-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="primary-btn" disabled={selected === 0} onClick={confirm}>
              {selected === 0 ? 'Import selected' : `Import ${items(selected)}`}
            </button>
          </div>
        </>
      )}
    </ModalSheet>
  );
}
