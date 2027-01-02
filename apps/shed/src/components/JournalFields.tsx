import React, { useId } from 'react';
import { MOODS, SHORT_MAX, TEXT_MAX, TITLE_MAX, type JournalEntry, type JournalForm, type JournalType } from '../lib/journal';
import { TitleField } from './TitleField';

interface JournalFieldsProps {
  form: JournalForm;
  type: JournalType;
  onChange: (next: Partial<JournalForm>) => void;
  journalEntries?: readonly JournalEntry[];
}

const setValue = (form: JournalForm, fieldId: string, value: string): Partial<JournalForm> => ({
  values: { ...form.values, [fieldId]: value },
});

/** One shared form for any journal type, rendered from its field list. */
export const JournalFields: React.FC<JournalFieldsProps> = ({ form, type, onChange, journalEntries }) => {
  const moodName = useId();
  return (
    <div className="journal-form-fields">
      {type.trackByTitle && journalEntries ? (
        <TitleField
          value={form.title}
          type={type}
          entries={journalEntries}
          onChange={(title) => onChange({ title })}
          onPick={(s) => onChange({ title: s.name, values: { ...form.values, ...s.values } })}
        />
      ) : (
        <label className="field">
          <span className="field-label">Title</span>
          <input
            className="input"
            value={form.title}
            maxLength={TITLE_MAX}
            autoComplete="off"
            onChange={(e) => onChange({ title: e.target.value })}
          />
        </label>
      )}

      <label className="field">
        <span className="field-label">Date and time</span>
        <input className="input" type="datetime-local" value={form.when} onChange={(e) => onChange({ when: e.target.value })} />
      </label>

      {type.fields.map((field) => {
        const value = form.values[field.id] ?? '';
        if (field.kind === 'section') {
          return (
            <div key={field.id} className="journal-section">
              <span>{field.name}</span>
            </div>
          );
        }
        if (field.kind === 'mood') {
          return (
            <fieldset key={field.id} className="mood-field">
              <legend className="field-label">{field.name} (optional)</legend>
              <div className="mood-group">
                {MOODS.map((m) => (
                  <label key={m.emoji} className={`mood-option ${value === m.emoji ? 'is-active' : ''}`}>
                    <input
                      type="radio"
                      name={`${moodName}-${field.id}`}
                      checked={value === m.emoji}
                      aria-label={m.label}
                      onChange={() => onChange(setValue(form, field.id, m.emoji))}
                      onClick={() => value === m.emoji && onChange(setValue(form, field.id, ''))}
                    />
                    <span aria-hidden="true">{m.emoji}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          );
        }
        if (field.kind === 'long') {
          return (
            <label key={field.id} className="field">
              <span className="field-label">{field.name}</span>
              <textarea
                className="input journal-text"
                rows={4}
                value={value}
                maxLength={TEXT_MAX}
                onChange={(e) => onChange(setValue(form, field.id, e.target.value))}
              />
            </label>
          );
        }
        if (field.kind === 'choice') {
          const longest = Math.max(1, ...field.options.map((opt) => opt.length), value.length);
          return (
            <label key={field.id} className="field journal-field-compact">
              <span className="field-label">{field.name}</span>
              <select className="input" style={{ width: `${longest + 3}ch` }} value={value} onChange={(e) => onChange(setValue(form, field.id, e.target.value))}>
                <option value=""> </option>
                {value && !field.options.includes(value) && <option value={value}>{value}</option>}
                {field.options.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          );
        }
        return (
          <label key={field.id} className={`field${field.kind === 'number' ? ' journal-field-compact' : ''}`}>
            <span className="field-label">{field.name}</span>
            <input
              className="input"
              value={value}
              maxLength={field.kind === 'short' ? SHORT_MAX : 20}
              inputMode={field.kind === 'number' ? 'decimal' : undefined}
              autoComplete="off"
              onChange={(e) => {
                const next = field.kind === 'number' ? e.target.value.replace(/[^\d.,-]/g, '') : e.target.value;
                onChange(setValue(form, field.id, next));
              }}
            />
          </label>
        );
      })}
    </div>
  );
};
