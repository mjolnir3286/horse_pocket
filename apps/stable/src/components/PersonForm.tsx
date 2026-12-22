import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { ColorSelect, ModalSheet, TrashDeleteButton, type ColorOption } from '@hp/shared';
import {
  AVATAR_COLORS,
  CADENCES,
  CONTACT_LABELS,
  DETAIL_MAX,
  FIELD_MAX,
  MAX_CONTACTS,
  MAX_DATES,
  MAX_TAGS,
  NAME_MAX,
  ROLE_MAX,
  TAG_MAX,
  cleanTag,
  hasTag,
  type Cadence,
  type ContactLabel,
  type ContactValue,
  type Person,
} from '../lib/people';
import { newId } from '../lib/data';
import { DateField } from './DateField';

const COLOR_OPTIONS: readonly ColorOption[] = AVATAR_COLORS.map((c) => ({ value: c.value, label: c.label, color: `var(--avatar-${c.value})` }));

interface Props {
  mode: 'add' | 'edit';
  initial: Person;
  knownTags: readonly string[];
  onSave: (person: Person) => void;
  /** Edit mode: asks to delete the person (the app confirms first). */
  onDelete?: () => void;
  onClose: () => void;
}

function ContactRows({
  kind,
  rows,
  onChange,
}: {
  kind: 'phone' | 'email';
  rows: ContactValue[];
  onChange: (rows: ContactValue[]) => void;
}) {
  const noun = kind === 'phone' ? 'phone' : 'email';
  return (
    <div className="contact-rows">
      {rows.map((row, i) => (
        <div key={i} className="contact-row">
          <select
            className="hp-input contact-label"
            aria-label={`${noun} ${i + 1} label`}
            value={row.label}
            onChange={(e) => onChange(rows.map((r, j) => (j === i ? { ...r, label: e.target.value as ContactLabel } : r)))}
          >
            {CONTACT_LABELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
          <input
            className="hp-input"
            type={kind === 'phone' ? 'tel' : 'email'}
            inputMode={kind === 'phone' ? 'tel' : 'email'}
            autoComplete="off"
            maxLength={FIELD_MAX}
            aria-label={`${kind === 'phone' ? 'Phone' : 'Email'} ${i + 1}`}
            value={row.value}
            onChange={(e) => onChange(rows.map((r, j) => (j === i ? { ...r, value: e.target.value } : r)))}
          />
          <TrashDeleteButton label={`Remove ${noun} ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i))} />
        </div>
      ))}
      {rows.length < MAX_CONTACTS && (
        <button type="button" className="ghost-btn add-row-btn" onClick={() => onChange([...rows, { label: kind === 'phone' ? 'Mobile' : 'Home', value: '' }])}>
          <Plus size={16} aria-hidden="true" />
          Add {noun}
        </button>
      )}
    </div>
  );
}

/** Add or edit a person. Pinned Cancel and Save at the bottom, like the other apps' forms. */
export function PersonForm({ mode, initial, knownTags, onSave, onDelete, onClose }: Props) {
  const [draft, setDraft] = useState<Person>(initial);
  const [newTag, setNewTag] = useState('');
  const [error, setError] = useState('');
  const set = <K extends keyof Person>(key: K, value: Person[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const tagChoices = [...knownTags, ...draft.tags.filter((t) => !knownTags.some((k) => k.toLowerCase() === t.toLowerCase()))];

  const toggleTag = (tag: string) =>
    set('tags', hasTag(draft, tag) ? draft.tags.filter((t) => t.toLowerCase() !== tag.toLowerCase()) : [...draft.tags, tag].slice(0, MAX_TAGS));

  const addTag = () => {
    const tag = cleanTag(newTag);
    if (!tag) return;
    const existing = tagChoices.find((t) => t.toLowerCase() === tag.toLowerCase());
    if (!hasTag(draft, existing ?? tag)) set('tags', [...draft.tags, existing ?? tag].slice(0, MAX_TAGS));
    setNewTag('');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const first = draft.first.replace(/\s+/g, ' ').trim();
    if (!first) {
      setError('Add a first name.');
      return;
    }
    onSave({
      ...draft,
      first,
      last: draft.last.replace(/\s+/g, ' ').trim(),
      role: draft.role.replace(/\s+/g, ' ').trim(),
      phones: draft.phones.map((p) => ({ ...p, value: p.value.trim() })).filter((p) => p.value),
      emails: draft.emails.map((p) => ({ ...p, value: p.value.trim() })).filter((p) => p.value),
      address: draft.address.trim(),
      workplace: draft.workplace.trim(),
      favorites: draft.favorites.trim(),
      sizes: draft.sizes.trim(),
      dietary: draft.dietary.trim(),
      dates: draft.dates.filter((d) => d.date).map((d) => ({ ...d, label: d.label.trim() || 'Date' })),
    });
  };

  return (
    <ModalSheet
      open
      onClose={onClose}
      kicker={mode === 'add' ? 'New' : 'Edit'}
      title={mode === 'add' ? 'Add person' : 'Edit person'}
      dismiss="cancel"
      showDismissButton={false}
      className="person-form-sheet"
    >
      <form className="person-form" onSubmit={submit} noValidate>
        <div className="form-grid two">
          <label className="hp-field">
            <span className="hp-field-label">First name</span>
            <input
              className="hp-input"
              autoComplete="off"
              maxLength={NAME_MAX}
              value={draft.first}
              onChange={(e) => {
                set('first', e.target.value);
                setError('');
              }}
            />
          </label>
          <label className="hp-field">
            <span className="hp-field-label">Last name</span>
            <input className="hp-input" autoComplete="off" maxLength={NAME_MAX} value={draft.last} onChange={(e) => set('last', e.target.value)} />
          </label>
        </div>
        <label className="hp-field">
          <span className="hp-field-label">Role or relationship</span>
          <input className="hp-input" maxLength={ROLE_MAX} placeholder="Brother-in-law, college roommate…" value={draft.role} onChange={(e) => set('role', e.target.value)} />
        </label>

        <fieldset className="hp-field">
          <legend className="hp-field-label">Tags</legend>
          <div className="hp-chip-scroll tag-choices wrap" role="group" aria-label="Tags">
            {tagChoices.map((tag) => {
              const on = hasTag(draft, tag);
              return (
                <button key={tag} type="button" className={on ? 'filter-chip active' : 'filter-chip'} aria-pressed={on} onClick={() => toggleTag(tag)}>
                  {tag}
                </button>
              );
            })}
          </div>
          <div className="tag-new">
            <input
              className="hp-input"
              placeholder="New tag"
              aria-label="New tag"
              maxLength={TAG_MAX}
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addTag();
                }
              }}
            />
            <button type="button" className="secondary-btn" onClick={addTag} disabled={!cleanTag(newTag)}>
              Add
            </button>
          </div>
        </fieldset>

        <ColorSelect value={draft.color} options={COLOR_OPTIONS} onChange={(v) => set('color', v)} label="Color" showLabel />

        <h3 className="form-section-title">Details</h3>
        <div className="hp-field">
          <span className="hp-field-label">Phone</span>
          <ContactRows kind="phone" rows={draft.phones} onChange={(rows) => set('phones', rows)} />
        </div>
        <div className="hp-field">
          <span className="hp-field-label">Email</span>
          <ContactRows kind="email" rows={draft.emails} onChange={(rows) => set('emails', rows)} />
        </div>
        <label className="hp-field">
          <span className="hp-field-label">Address</span>
          <textarea className="hp-input" rows={2} maxLength={FIELD_MAX} value={draft.address} onChange={(e) => set('address', e.target.value)} />
        </label>
        <label className="hp-field">
          <span className="hp-field-label">Workplace</span>
          <input className="hp-input" maxLength={FIELD_MAX} value={draft.workplace} onChange={(e) => set('workplace', e.target.value)} />
        </label>
        <label className="hp-field">
          <span className="hp-field-label">Favorites</span>
          <textarea className="hp-input" rows={2} maxLength={DETAIL_MAX} placeholder="Coffee order, team, books…" value={draft.favorites} onChange={(e) => set('favorites', e.target.value)} />
        </label>
        <label className="hp-field">
          <span className="hp-field-label">Sizes</span>
          <input className="hp-input" maxLength={DETAIL_MAX} placeholder="Shirt M, shoe 9…" value={draft.sizes} onChange={(e) => set('sizes', e.target.value)} />
        </label>
        <label className="hp-field">
          <span className="hp-field-label">Allergies and diet</span>
          <input className="hp-input" maxLength={DETAIL_MAX} value={draft.dietary} onChange={(e) => set('dietary', e.target.value)} />
        </label>

        <h3 className="form-section-title">Dates</h3>
        <DateField label="Birthday" value={draft.birthday} onChange={(v) => set('birthday', v)} />
        <DateField label="Anniversary" value={draft.anniversary} onChange={(v) => set('anniversary', v)} />
        {draft.dates.map((d, i) => (
          <div key={d.id} className="custom-date">
            <div className="custom-date-head">
              <input
                className="hp-input"
                placeholder="Label, like Graduation"
                aria-label={`Date ${i + 1} label`}
                maxLength={NAME_MAX}
                value={d.label}
                onChange={(e) => set('dates', draft.dates.map((x) => (x.id === d.id ? { ...x, label: e.target.value } : x)))}
              />
              <TrashDeleteButton label={`Remove date ${i + 1}`} onClick={() => set('dates', draft.dates.filter((x) => x.id !== d.id))} />
            </div>
            <DateField label={d.label || `Date ${i + 1}`} hideLabel value={d.date} onChange={(v) => set('dates', draft.dates.map((x) => (x.id === d.id ? { ...x, date: v } : x)))} />
          </div>
        ))}
        {draft.dates.length < MAX_DATES && (
          <button type="button" className="ghost-btn add-row-btn" onClick={() => set('dates', [...draft.dates, { id: newId(), label: '', date: '' }])}>
            <Plus size={16} aria-hidden="true" />
            Add date
          </button>
        )}
        <label className="hp-field">
          <span className="hp-field-label">Check in</span>
          <select className="hp-input" value={draft.cadence} onChange={(e) => set('cadence', e.target.value as Cadence)}>
            {CADENCES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </label>

        {error && (
          <p className="hp-form-error" role="alert">
            {error}
          </p>
        )}
        <div className="hp-form-actions">
          {mode === 'edit' && onDelete && <TrashDeleteButton label={`Delete ${initial.first} ${initial.last}`.trim()} onClick={onDelete} />}
          <span className="hp-form-spacer" />
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary-btn">
            {mode === 'add' ? 'Add' : 'Save'}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
