import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { ColorSelect, FullScreenView, TrashDeleteButton, findItemByName, type ColorOption } from '@hp/shared';
import {
  AVATAR_COLORS,
  CADENCES,
  CONTACT_LABELS,
  DETAIL_MAX,
  FIELD_MAX,
  MAX_CONTACTS,
  MAX_DATES,
  MAX_FIELDS,
  MAX_LINKS,
  MAX_TAGS,
  NAME_MAX,
  NOTE_MAX,
  RELATIONS,
  ROLE_MAX,
  fieldsToShow,
  fullName,
  hasTag,
  sortPeople,
  type Cadence,
  type ContactLabel,
  type ContactValue,
  type FieldDef,
  type Person,
  type PersonLink,
  type PersonNote,
  type TagDef,
} from '../lib/people';
import { newId } from '../lib/data';
import { Avatar } from './Avatar';
import { DateField } from './DateField';
import { TagDot } from './TagDot';

/** Title choices. Anything else (a rank, Prof., Rev., …) goes in Custom…. */
const TITLE_OPTIONS: readonly string[] = ['Mr.', 'Mrs.', 'Ms.', 'Miss', 'Dr.'];
const CUSTOM_TITLE = '__custom__';

const COLOR_OPTIONS: readonly ColorOption[] = AVATAR_COLORS.map((c) => ({ value: c.value, label: c.label, color: `var(--avatar-${c.value})` }));

/** Quick picks for Relationship to me. Any text works. */
const RELATION_LABELS = RELATIONS.map((r) => r.label);
const ME_SUGGESTIONS = ['Wife', 'Husband', 'Partner', 'Mother', 'Father', 'Daughter', 'Son', 'Sister', 'Brother', 'Grandparent', 'Cousin', 'Best friend', 'Friend', 'Coworker', 'Manager', 'Neighbor'];

export type FormSection = 'details' | 'info' | 'dates' | 'connections' | 'notes';
export type ManagerKind = 'tags' | 'fields' | 'dates';

interface Props {
  mode: 'add' | 'edit';
  initial: Person;
  /** Everyone in Stable, for the Connections search. */
  people: readonly Person[];
  tags: readonly TagDef[];
  fields: readonly FieldDef[];
  dateFields: readonly FieldDef[];
  /** Scrolls to this section when the form opens, such as Connections from the card's link icon. */
  focusSection?: FormSection;
  /** Saves the person. Their links are saved both ways by the app. */
  onSave: (person: Person) => void;
  /** Edit mode: asks to delete the person (the app confirms first). */
  onDelete?: () => void;
  onClose: () => void;
  /** Opens Tags, Custom fields or Custom dates on top of the form. */
  onOpenManager: (kind: ManagerKind) => void;
  /** Finds the custom field or date with this name, or adds it, and returns it. */
  onCreateField: (kind: 'fields' | 'dates', name: string) => FieldDef | null;
}

function ContactRows({ kind, rows, onChange }: { kind: 'phone' | 'email'; rows: ContactValue[]; onChange: (rows: ContactValue[]) => void }) {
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

/** A form section: a heading with an optional icon button on the same line (such as Edit tags). */
function FormSectionBlock({ id, title, action, children }: { id: FormSection; title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="form-section" data-section={id} aria-label={title}>
      <div className="form-section-head">
        <h3 className="form-section-title">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function ManageButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="ghost-btn icon-btn" aria-label={label} title={label} onClick={onClick}>
      <Pencil size={16} aria-hidden="true" />
    </button>
  );
}

/**
 * A text box with its own suggestion list (instead of a native <datalist>, which some Android browsers draw as a
 * dead arrow or blank pills above the keyboard). The list opens on focus or typing, filters by what's typed, fills
 * the box when a suggestion is tapped, and closes on selection, blur or Escape. It sits in the form's flow, so the
 * pinned buttons never cover it.
 */
function SuggestInput({
  value,
  onChange,
  suggestions,
  label,
  placeholder,
  maxLength,
  inputRef,
  onEnter,
}: {
  value: string;
  onChange: (value: string) => void;
  suggestions: readonly string[];
  label: string;
  placeholder?: string;
  maxLength: number;
  inputRef?: RefObject<HTMLInputElement | null>;
  onEnter?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const typed = value.trim().toLowerCase();
  const matches = suggestions.filter((s) => s.toLowerCase().includes(typed) && s.toLowerCase() !== typed).slice(0, 8);
  const showList = open && matches.length > 0;
  useEffect(() => {
    if (showList) listRef.current?.scrollIntoView({ block: 'nearest' });
  }, [showList, matches.length]);
  const choose = (s: string) => {
    onChange(s);
    setOpen(false);
  };
  return (
    <div className="suggest-box">
      <input
        ref={inputRef}
        className="hp-input"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label={label}
        placeholder={placeholder}
        maxLength={maxLength}
        autoComplete="off"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onEnter) {
            e.preventDefault();
            setOpen(false);
            onEnter();
          } else if (e.key === 'Escape' && showList) {
            e.stopPropagation();
            setOpen(false);
          }
        }}
      />
      {showList && (
        <ul ref={listRef} id={listId} className="connection-matches suggest-list" role="listbox" aria-label={`${label} suggestions`}>
          {matches.map((s) => (
            <li key={s} role="option" aria-selected={false}>
              <button type="button" className="connection-match" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(s)}>
                {s}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * "Add another field" row for Info and Important Dates: type a name (existing ones are suggested) and
 * press Add. A new name becomes a custom field or date for everyone to use.
 */
function AddFieldRow({ noun, defs, shownIds, onAdd }: { noun: string; defs: readonly FieldDef[]; shownIds: ReadonlySet<string>; onAdd: (name: string) => boolean }) {
  const [name, setName] = useState('');
  const choices = defs.filter((d) => !shownIds.has(d.id)).map((d) => d.name);
  const add = () => {
    if (name.trim() && onAdd(name)) setName('');
  };
  return (
    <div className="field-add">
      <SuggestInput value={name} onChange={setName} suggestions={choices} label={`New ${noun} name`} placeholder={`Add ${noun}`} maxLength={NAME_MAX} onEnter={add} />
      <button type="button" className="secondary-btn" onClick={add} disabled={!name.trim()}>
        <Plus size={16} aria-hidden="true" /> Add
      </button>
    </div>
  );
}

/**
 * The Connections add row: search people by name (matches drop down as you type), type how they're
 * related, then Add. The row clears and stays below the list, ready for the next one.
 */
function AddConnectionRow({ candidates, onAdd }: { candidates: readonly Person[]; onAdd: (link: PersonLink) => void }) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Person | null>(null);
  const [relation, setRelation] = useState('');
  const [open, setOpen] = useState(false);
  const relationRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = picked
    ? []
    : candidates.filter((p) => words.length > 0 && words.every((w) => fullName(p).toLowerCase().includes(w))).slice(0, 6);

  const showList = open && matches.length > 0;
  // The list sits in the form's flow, so bring it into view above the pinned buttons as it opens.
  useEffect(() => {
    if (showList) listRef.current?.scrollIntoView({ block: 'nearest' });
  }, [showList, matches.length]);

  const choose = (p: Person) => {
    setPicked(p);
    setQuery(fullName(p));
    setOpen(false);
    relationRef.current?.focus();
  };
  const add = () => {
    const person = picked ?? (matches.length === 1 ? matches[0] : null);
    const label = relation.replace(/\s+/g, ' ').trim();
    if (!person || !label) return;
    onAdd({ personId: person.id, relation: label.slice(0, NAME_MAX) });
    setPicked(null);
    setQuery('');
    setRelation('');
    searchRef.current?.focus();
  };

  return (
    <div className="connection-add">
      <div className="connection-search">
        <input
          ref={searchRef}
          className="hp-input"
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-label="Search people to link"
          placeholder="Search people"
          autoComplete="off"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPicked(null);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (matches[0]) choose(matches[0]);
            } else if (e.key === 'Escape' && open) {
              e.stopPropagation();
              setOpen(false);
            }
          }}
        />
        {showList && (
          <ul ref={listRef} id={listId} className="connection-matches" role="listbox" aria-label="Matching people">
            {matches.map((p) => (
              <li key={p.id} role="option" aria-selected={false}>
                <button type="button" className="connection-match" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(p)}>
                  <Avatar person={p} size="sm" />
                  <span>{fullName(p)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="connection-relation">
        <SuggestInput
          inputRef={relationRef}
          value={relation}
          onChange={setRelation}
          suggestions={RELATION_LABELS}
          label="Relationship"
          placeholder={picked ? `${picked.first} is their…` : 'Relationship'}
          maxLength={NAME_MAX}
          onEnter={add}
        />
        <button type="button" className="secondary-btn" onClick={add} disabled={!(picked ?? (matches.length === 1 ? matches[0] : null)) || !relation.trim()}>
          <Plus size={16} aria-hidden="true" /> Add
        </button>
      </div>
    </div>
  );
}

/**
 * Add or edit a person: a full-screen view (pinned back arrow on top, pinned Delete / Cancel / Save
 * below, the page behind locked, Back closes it) with Details, Info, Important Dates, Connections and Notes.
 */
export function PersonForm({ mode, initial, people, tags, fields, dateFields, focusSection, onSave, onDelete, onClose, onOpenManager, onCreateField }: Props) {
  const [draft, setDraft] = useState<Person>(initial);
  /** Custom fields and dates added in this session, shown even while still empty. */
  const [addedFields, setAddedFields] = useState<string[]>([]);
  const [addedDates, setAddedDates] = useState<string[]>([]);
  const [error, setError] = useState('');
  /** Edit mode: First and Last name stay hidden until the pencil in the header opens them. */
  const [nameOpen, setNameOpen] = useState(false);
  const [titleCustom, setTitleCustom] = useState(() => {
    const role = initial.role.trim();
    return role !== '' && !TITLE_OPTIONS.includes(role);
  });
  const firstRef = useRef<HTMLInputElement>(null);
  const formId = useId();
  const bodyRef = useRef<HTMLFormElement>(null);
  const set = <K extends keyof Person>(key: K, value: Person[K]) => setDraft((d) => ({ ...d, [key]: value }));

  useEffect(() => {
    if (!focusSection || focusSection === 'details') return;
    bodyRef.current?.querySelector(`[data-section="${focusSection}"]`)?.scrollIntoView({ block: 'start' });
  }, [focusSection]);

  const tagChoices = [...tags.map((t) => t.name), ...draft.tags.filter((t) => !tags.some((k) => k.name.toLowerCase() === t.toLowerCase()))];
  const toggleTag = (tag: string) =>
    set('tags', hasTag(draft, tag) ? draft.tags.filter((t) => t.toLowerCase() !== tag.toLowerCase()) : [...draft.tags, tag].slice(0, MAX_TAGS));

  const shownFields = useMemo(
    () => fieldsToShow(fields, [...draft.fields, ...addedFields.map((fieldId) => ({ fieldId }))]),
    [fields, draft.fields, addedFields]
  );
  const shownDates = useMemo(
    () => fieldsToShow(dateFields, [...draft.dates, ...addedDates.map((fieldId) => ({ fieldId }))]),
    [dateFields, draft.dates, addedDates]
  );
  const fieldValue = (id: string) => draft.fields.find((f) => f.fieldId === id)?.value ?? '';
  const dateValue = (id: string) => draft.dates.find((d) => d.fieldId === id)?.date ?? '';
  const setField = (fieldId: string, value: string) =>
    set('fields', draft.fields.some((f) => f.fieldId === fieldId) ? draft.fields.map((f) => (f.fieldId === fieldId ? { ...f, value } : f)) : [...draft.fields, { fieldId, value }]);
  const setDate = (fieldId: string, date: string) =>
    set('dates', draft.dates.some((d) => d.fieldId === fieldId) ? draft.dates.map((d) => (d.fieldId === fieldId ? { ...d, date } : d)) : [...draft.dates, { fieldId, date }]);
  const removeField = (fieldId: string) => {
    set('fields', draft.fields.filter((f) => f.fieldId !== fieldId));
    setAddedFields((ids) => ids.filter((id) => id !== fieldId));
  };
  const removeDate = (fieldId: string) => {
    set('dates', draft.dates.filter((d) => d.fieldId !== fieldId));
    setAddedDates((ids) => ids.filter((id) => id !== fieldId));
  };
  const addField = (kind: 'fields' | 'dates', name: string): boolean => {
    const defs = kind === 'fields' ? fields : dateFields;
    const shown = kind === 'fields' ? shownFields : shownDates;
    if (shown.length >= (kind === 'fields' ? MAX_FIELDS : MAX_DATES)) return false;
    const def = findItemByName(defs, name) ?? onCreateField(kind, name);
    if (!def) return false;
    if (kind === 'fields') setAddedFields((ids) => (ids.includes(def.id) ? ids : [...ids, def.id]));
    else setAddedDates((ids) => (ids.includes(def.id) ? ids : [...ids, def.id]));
    return true;
  };

  const linkable = useMemo(
    () => sortPeople(people.filter((p) => p.id !== draft.id && !draft.links.some((l) => l.personId === p.id))),
    [people, draft.id, draft.links]
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const first = draft.first.replace(/\s+/g, ' ').trim();
    if (!first) {
      setError('Add a first name.');
      setNameOpen(true);
      return;
    }
    const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
    onSave({
      ...draft,
      first,
      last: clean(draft.last),
      role: clean(draft.role),
      phones: draft.phones.map((p) => ({ ...p, value: p.value.trim() })).filter((p) => p.value),
      emails: draft.emails.map((p) => ({ ...p, value: p.value.trim() })).filter((p) => p.value),
      address: draft.address.trim(),
      relationshipToMe: clean(draft.relationshipToMe).slice(0, NAME_MAX),
      fields: draft.fields.map((f) => ({ ...f, value: f.value.trim() })).filter((f) => f.value && fields.some((d) => d.id === f.fieldId)),
      dates: draft.dates.filter((d) => d.date && dateFields.some((x) => x.id === d.fieldId)),
      links: draft.links.filter((l) => l.relation.trim()).map((l) => ({ ...l, relation: clean(l.relation) })),
      notes: draft.notes.map((n) => ({ ...n, text: n.text.trim() })).filter((n) => n.text),
    });
  };

  useEffect(() => {
    if (error && nameOpen) firstRef.current?.focus();
  }, [error, nameOpen]);

  const openName = () => {
    setNameOpen(true);
    setTimeout(() => firstRef.current?.focus(), 0);
  };

  const showName = mode === 'add' || nameOpen || !!error;
  const name = fullName(initial) || 'person';
  const liveName = fullName(draft).replace(/\s+/g, ' ').trim();
  return (
    <FullScreenView
      open
      onClose={onClose}
      kicker={mode === 'add' ? 'New' : 'Edit'}
      title={mode === 'add' ? 'Add person' : liveName || 'Edit person'}
      headerActions={
        mode === 'edit' ? (
          <button
            type="button"
            className="ghost-btn icon-btn"
            aria-label={nameOpen ? 'Hide name fields' : 'Edit name'}
            title={nameOpen ? 'Hide name fields' : 'Edit name'}
            aria-expanded={nameOpen}
            onClick={() => (nameOpen ? setNameOpen(false) : openName())}
          >
            <Pencil size={18} aria-hidden="true" />
          </button>
        ) : undefined
      }
      className="person-form-screen"
      footer={
        <div className="hp-form-actions">
          {mode === 'edit' && onDelete && <TrashDeleteButton label={`Delete ${name}`} onClick={onDelete} />}
          <span className="hp-form-spacer" />
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form={formId} className="primary-btn">
            {mode === 'add' ? 'Add' : 'Save'}
          </button>
        </div>
      }
    >
      <form id={formId} ref={bodyRef} className="person-form" onSubmit={submit} noValidate>
        <FormSectionBlock id="details" title="Details">
          {showName && (
          <div className="form-grid two">
            <label className="hp-field">
              <span className="hp-field-label">First name</span>
              <input
                ref={firstRef}
                className="hp-input"
                autoComplete="off"
                maxLength={NAME_MAX}
                value={draft.first}
                aria-invalid={error ? true : undefined}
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
          )}
          {error && (
            <p className="hp-form-error" role="alert">
              {error}
            </p>
          )}
          <div className="hp-field">
            <label className="hp-field-label" htmlFor={`${formId}-title`}>
              Title
            </label>
            <div className={titleCustom ? 'title-row custom' : 'title-row'}>
              <select
                id={`${formId}-title`}
                className="hp-input"
                value={titleCustom ? CUSTOM_TITLE : draft.role.trim()}
                onChange={(e) => {
                  const v = e.target.value;
                  setTitleCustom(v === CUSTOM_TITLE);
                  set('role', v === CUSTOM_TITLE ? '' : v);
                }}
              >
                <option value="">None</option>
                {TITLE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
                <option value={CUSTOM_TITLE}>Custom…</option>
              </select>
              {titleCustom && (
                <input
                  className="hp-input"
                  aria-label="Custom title"
                  placeholder="Custom title"
                  autoComplete="off"
                  maxLength={ROLE_MAX}
                  value={draft.role}
                  onChange={(e) => set('role', e.target.value)}
                />
              )}
            </div>
          </div>
          <div className="hp-field">
            <span className="hp-field-label">Phone</span>
            <ContactRows kind="phone" rows={draft.phones} onChange={(rows) => set('phones', rows)} />
          </div>
          <div className="hp-field">
            <span className="hp-field-label">Email</span>
            <ContactRows kind="email" rows={draft.emails} onChange={(rows) => set('emails', rows)} />
          </div>
          <label className="hp-field">
            <span className="hp-field-label">Home address</span>
            <textarea className="hp-input" rows={2} maxLength={FIELD_MAX} value={draft.address} onChange={(e) => set('address', e.target.value)} />
          </label>
          <fieldset className="hp-field">
            <div className="form-field-head">
              <legend className="hp-field-label">Tags</legend>
              <ManageButton label="Edit tags" onClick={() => onOpenManager('tags')} />
            </div>
            <div className="hp-chip-scroll tag-choices wrap" role="group" aria-label="Tags">
              {tagChoices.map((tag) => {
                const on = hasTag(draft, tag);
                const def = tags.find((t) => t.name.toLowerCase() === tag.toLowerCase());
                return (
                  <button key={tag} type="button" className={on ? 'filter-chip active' : 'filter-chip'} aria-pressed={on} onClick={() => toggleTag(tag)}>
                    <TagDot color={def?.color ?? null} />
                    {tag}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="form-grid two">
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
            <ColorSelect value={draft.color} options={COLOR_OPTIONS} onChange={(v) => set('color', v)} label="Color" showLabel />
          </div>
        </FormSectionBlock>

        <FormSectionBlock id="info" title="Info" action={<ManageButton label="Edit custom fields" onClick={() => onOpenManager('fields')} />}>
          {shownFields.map((def) => (
            <div key={def.id} className="custom-field">
              <label className="hp-field">
                <span className="hp-field-label">{def.name}</span>
                <input className="hp-input" maxLength={DETAIL_MAX} value={fieldValue(def.id)} onChange={(e) => setField(def.id, e.target.value)} />
              </label>
              {!def.isDefault && <TrashDeleteButton label={`Remove ${def.name}`} onClick={() => removeField(def.id)} />}
            </div>
          ))}
          {shownFields.length < MAX_FIELDS && <AddFieldRow noun="field" defs={fields} shownIds={new Set(shownFields.map((d) => d.id))} onAdd={(n) => addField('fields', n)} />}
        </FormSectionBlock>

        <FormSectionBlock id="dates" title="Important dates" action={<ManageButton label="Edit custom dates" onClick={() => onOpenManager('dates')} />}>
          <DateField label="Birthday" value={draft.birthday} onChange={(v) => set('birthday', v)} />
          {shownDates.map((def) => (
            <div key={def.id} className="custom-field">
              <DateField label={def.name} value={dateValue(def.id)} onChange={(v) => setDate(def.id, v)} />
              {!def.isDefault && <TrashDeleteButton label={`Remove ${def.name}`} onClick={() => removeDate(def.id)} />}
            </div>
          ))}
          {shownDates.length < MAX_DATES && <AddFieldRow noun="date" defs={dateFields} shownIds={new Set(shownDates.map((d) => d.id))} onAdd={(n) => addField('dates', n)} />}
        </FormSectionBlock>

        <FormSectionBlock id="connections" title="Connections">
          <div className="hp-field">
            <span className="hp-field-label">Relationship to me</span>
            <SuggestInput
              value={draft.relationshipToMe}
              onChange={(v) => set('relationshipToMe', v)}
              suggestions={ME_SUGGESTIONS}
              label="Relationship to me"
              placeholder="Wife, brother, best friend…"
              maxLength={NAME_MAX}
            />
          </div>
          {draft.links.length > 0 && (
            <ul className="link-list form-links">
              {draft.links.map((l) => {
                const other = people.find((p) => p.id === l.personId);
                if (!other) return null;
                return (
                  <li key={l.personId} className="link-row">
                    <Avatar person={other} size="sm" />
                    <span className="link-text">
                      <span className="link-name">{fullName(other)}</span>
                      <input
                        className="hp-input link-relation"
                        aria-label={`How ${fullName(other)} is related`}
                        maxLength={NAME_MAX}
                        value={l.relation}
                        onChange={(e) => set('links', draft.links.map((x) => (x.personId === l.personId ? { ...x, relation: e.target.value } : x)))}
                      />
                    </span>
                    <TrashDeleteButton label={`Unlink ${fullName(other)}`} className="row-delete" onClick={() => set('links', draft.links.filter((x) => x.personId !== l.personId))} />
                  </li>
                );
              })}
            </ul>
          )}
          {draft.links.length < MAX_LINKS && linkable.length > 0 && (
            <AddConnectionRow candidates={linkable} onAdd={(link) => set('links', [...draft.links.filter((x) => x.personId !== link.personId), link])} />
          )}
        </FormSectionBlock>

        <FormSectionBlock id="notes" title="Notes">
          {draft.notes.map((n, i) => (
            <div key={n.id} className="custom-field">
              <textarea
                className="hp-input"
                rows={2}
                maxLength={NOTE_MAX}
                aria-label={`Note ${i + 1}`}
                value={n.text}
                onChange={(e) => set('notes', draft.notes.map((x) => (x.id === n.id ? { ...x, text: e.target.value } : x)))}
              />
              <TrashDeleteButton label={`Delete note ${i + 1}`} onClick={() => set('notes', draft.notes.filter((x) => x.id !== n.id))} />
            </div>
          ))}
          <button
            type="button"
            className="ghost-btn add-row-btn"
            onClick={() => set('notes', [...draft.notes, { id: newId(), text: '', at: new Date().toISOString() } satisfies PersonNote])}
          >
            <Plus size={16} aria-hidden="true" />
            Add note
          </button>
        </FormSectionBlock>
      </form>
    </FullScreenView>
  );
}
