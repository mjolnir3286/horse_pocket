import React, { useId } from 'react';
import { JOURNAL_KINDS, MOODS, DOSE_MAX, TEXT_MAX, TITLE_MAX, type JournalEntry, type JournalForm, type JournalKind } from '../lib/journal';
import { MedNameField } from './MedNameField';

interface JournalFieldsProps {
  form: JournalForm;
  onChange: (next: Partial<JournalForm>) => void;
  /** Adding picks the type first, so the Template select is hidden. Editing keeps it. */
  hideKind?: boolean;
  /** Set when adding: the saved journal entries that medication name suggestions come from. Editing leaves it unset. */
  medEntries?: readonly JournalEntry[];
}

/** The notepad-style fields for one journal entry. Used when adding and in the edit sheet. */
export const JournalFields: React.FC<JournalFieldsProps> = ({ form, onChange, hideKind, medEntries }) => {
  const moodName = useId();
  const isMed = form.kind === 'medication';
  const isThoughts = form.kind === 'thoughts';
  const doseField = isMed && (
    <label className="field grow med-dose-field">
      <span className="field-label">Dose</span>
      <input
        className="input"
        value={form.dose}
        maxLength={DOSE_MAX}
        placeholder="e.g. 200 mg"
        autoComplete="off"
        onChange={(e) => onChange({ dose: e.target.value })}
      />
    </label>
  );
  return (
    <>
      {!hideKind && (
        <label className="field">
          <span className="field-label">Template</span>
          <select className="input" value={form.kind} onChange={(e) => onChange({ kind: e.target.value as JournalKind })}>
            {JOURNAL_KINDS.map((k) => (
              <option key={k.key} value={k.key}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="field-row">
        {isMed && medEntries ? (
          <MedNameField
            value={form.title}
            entries={medEntries}
            onChange={(title) => onChange({ title })}
            onPick={(s) => onChange({ title: s.name, dose: s.dose })}
            doseField={doseField}
          />
        ) : (
          <>
            <label className="field grow">
              <span className="field-label">{isMed ? 'Medication name' : 'Title'}</span>
              <input
                className="input"
                value={form.title}
                maxLength={TITLE_MAX}
                autoComplete="off"
                onChange={(e) => onChange({ title: e.target.value })}
              />
            </label>
            {doseField}
          </>
        )}
      </div>

      <label className="field">
        <span className="field-label">Date and time</span>
        <input className="input" type="datetime-local" value={form.when} onChange={(e) => onChange({ when: e.target.value })} />
      </label>

      {isThoughts && (
        <fieldset className="mood-field">
          <legend className="field-label">How are you feeling? (optional)</legend>
          <div className="mood-group">
            {MOODS.map((m) => (
              <label key={m.emoji} className={`mood-option ${form.mood === m.emoji ? 'is-active' : ''}`}>
                <input
                  type="radio"
                  name={moodName}
                  checked={form.mood === m.emoji}
                  aria-label={m.label}
                  onChange={() => onChange({ mood: m.emoji })}
                  onClick={() => form.mood === m.emoji && onChange({ mood: '' })}
                />
                <span aria-hidden="true">{m.emoji}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {!isMed && (
        <label className="field">
          <span className="field-label">Text</span>
          <textarea
            className="input journal-text"
            rows={4}
            value={form.text}
            maxLength={TEXT_MAX}
            onChange={(e) => onChange({ text: e.target.value })}
          />
        </label>
      )}
    </>
  );
};
