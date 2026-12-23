import { useState } from 'react';
import { CalendarDays, Check, IdCard, Info, Link2, Mail, MapPin, NotebookPen, Pencil, Phone } from 'lucide-react';
import { DetailRow, DetailSection, DetailSections, ModalSheet, SectionHeadAction, TrashDeleteButton } from '@hp/shared';
import {
  CADENCES,
  cardPill,
  checkInDue,
  formatDate,
  fullName,
  nextOccurrence,
  whenText,
  yearsOn,
  meLabel,
  type FieldDef,
  type Person,
  type PersonNote,
  type TagDef,
} from '../lib/people';
import { Avatar } from './Avatar';
import { TagDot } from './TagDot';
import type { FormSection } from './PersonForm';

const telHref = (value: string) => 'tel:' + value.replace(/[^\d+*#,;]/g, '');

interface Props {
  person: Person;
  people: readonly Person[];
  tags: readonly TagDef[];
  fields: readonly FieldDef[];
  dateFields: readonly FieldDef[];
  /** The user's name on their graph node, for the Relationship to me row. */
  meName: string;
  today: Date;
  onClose: () => void;
  /** Opens Edit person, scrolled to a section. */
  onEdit: (section?: FormSection) => void;
  onDelete: () => void;
  onCheckIn: () => void;
  onOpenPerson: (id: string) => void;
  onUnlink: (otherId: string) => void;
  onAddNote: (text: string) => void;
  onEditNote: (note: PersonNote) => void;
  onDeleteNote: (noteId: string) => void;
}

const noteDate = (at: string) => new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

/** A person's title card: name, title and tags up top, then Details, Info, Important dates, Connections and Notes, all closed at first. */
export function PersonCard({ person, people, tags, fields, dateFields, meName, today, onClose, onEdit, onDelete, onCheckIn, onOpenPerson, onUnlink, onAddNote, onEditNote, onDeleteNote }: Props) {
  const [noteText, setNoteText] = useState('');
  const name = fullName(person);
  const pill = cardPill(person, today, dateFields);
  const due = checkInDue(person);

  const detailCount = person.phones.length + person.emails.length + (person.address ? 1 : 0);
  const infoRows = fields.flatMap((def) => {
    const value = person.fields.find((f) => f.fieldId === def.id)?.value;
    return value ? [{ def, value }] : [];
  });
  const dateRows = dateFields.flatMap((def) => {
    const date = person.dates.find((d) => d.fieldId === def.id)?.date;
    return date ? [{ def, date }] : [];
  });
  const dateCount = (person.birthday ? 1 : 0) + dateRows.length + (person.cadence !== 'none' ? 1 : 0);
  const connectionCount = person.links.length + (person.relationshipToMe ? 1 : 0);
  const notes = [...person.notes].sort((a, b) => b.at.localeCompare(a.at));

  const dateLine = (value: string, kind: 'birthday' | 'date', label = '') => {
    const next = nextOccurrence(value, today);
    const years = next ? yearsOn(value, next) : null;
    const turning = years === null ? '' : kind === 'birthday' ? `, turns ${years}` : /anniversary/i.test(label) ? `, ${years} years` : '';
    return (
      <>
        {formatDate(value)}
        {next && (
          <span className="muted small">
            {' '}
            · {whenText(next, today)}
            {turning}
          </span>
        )}
      </>
    );
  };

  const editIcon = <Pencil size={16} aria-hidden="true" />;

  return (
    <ModalSheet
      open
      onClose={onClose}
      kicker="Person"
      title={name}
      titleAside={
        <span className="card-title-actions">
          <button type="button" className="ghost-btn icon-btn" aria-label={`Edit ${name}`} title="Edit" onClick={() => onEdit()}>
            <Pencil size={16} aria-hidden="true" />
          </button>
          <TrashDeleteButton label={`Delete ${name}`} title="Delete" onClick={onDelete} />
        </span>
      }
      closeLabel="Close card"
      dismissStyle="x"
      className="person-card"
    >
      <div className="person-hero">
        <Avatar person={person} size="lg" />
        <div className="person-hero-text">
          {person.role && <p className="person-role">{person.role}</p>}
          {person.tags.length > 0 && (
            <div className="tag-chips" aria-label="Tags">
              {person.tags.map((t) => (
                <span key={t} className="tag-chip">
                  <TagDot color={tags.find((d) => d.name.toLowerCase() === t.toLowerCase())?.color ?? null} />
                  {t}
                </span>
              ))}
            </div>
          )}
          {pill && <span className={`date-pill${pill.due ? ' is-due' : ''}`}>{pill.text}</span>}
        </div>
      </div>

      <DetailSections>
        <DetailSection icon={<IdCard size={17} />} title="Details" count={detailCount} action={<SectionHeadAction label="Edit details" icon={editIcon} onClick={() => onEdit('details')} />}>
          {detailCount === 0 && <p className="muted small">No details yet.</p>}
          {person.phones.map((p, i) => (
            <DetailRow key={'p' + i} label={p.label}>
              <a className="contact-link" href={telHref(p.value)}>
                <Phone size={14} aria-hidden="true" />
                {p.value}
              </a>
            </DetailRow>
          ))}
          {person.emails.map((p, i) => (
            <DetailRow key={'e' + i} label={p.label}>
              <a className="contact-link" href={'mailto:' + p.value}>
                <Mail size={14} aria-hidden="true" />
                {p.value}
              </a>
            </DetailRow>
          ))}
          {person.address && (
            <DetailRow label="Home">
              <span className="contact-link plain">
                <MapPin size={14} aria-hidden="true" />
                <span className="pre-line">{person.address}</span>
              </span>
            </DetailRow>
          )}
        </DetailSection>

        <DetailSection icon={<Info size={17} />} title="Info" count={infoRows.length} action={<SectionHeadAction label="Edit info" icon={editIcon} onClick={() => onEdit('info')} />}>
          {infoRows.length === 0 && <p className="muted small">No info yet.</p>}
          {infoRows.map(({ def, value }) => (
            <DetailRow key={def.id} label={def.name}>
              <span className="pre-line">{value}</span>
            </DetailRow>
          ))}
        </DetailSection>

        <DetailSection icon={<CalendarDays size={17} />} title="Important dates" count={dateCount} action={<SectionHeadAction label="Edit important dates" icon={editIcon} onClick={() => onEdit('dates')} />}>
          {person.birthday && <DetailRow label="Birthday">{dateLine(person.birthday, 'birthday')}</DetailRow>}
          {dateRows.map(({ def, date }) => (
            <DetailRow key={def.id} label={def.name}>
              {dateLine(date, 'date', def.name)}
            </DetailRow>
          ))}
          <DetailRow label="Check in">
            {CADENCES.find((c) => c.key === person.cadence)?.label}
            {due && <span className="muted small"> · {whenText(due, today, 'checkin')}</span>}
          </DetailRow>
          <DetailRow label="Last check-in">{person.lastCheckIn ? formatDate(person.lastCheckIn) : 'Not yet'}</DetailRow>
          <div className="section-actions">
            <button type="button" className="primary-btn" onClick={onCheckIn}>
              <Check size={16} aria-hidden="true" />
              Checked in today
            </button>
          </div>
        </DetailSection>

        <DetailSection icon={<Link2 size={17} />} title="Connections" count={connectionCount} action={<SectionHeadAction label="Link people" icon={<Link2 size={16} aria-hidden="true" />} onClick={() => onEdit('connections')} />}>
          {person.relationshipToMe && <DetailRow label={`To ${meLabel(meName)}`}>{person.relationshipToMe}</DetailRow>}
          {connectionCount === 0 && <p className="muted small">Not linked to anyone yet.</p>}
          <ul className="link-list">
            {person.links.map((l) => {
              const other = people.find((p) => p.id === l.personId);
              if (!other) return null;
              return (
                <li key={l.personId} className="link-row">
                  <button type="button" className="link-open" onClick={() => onOpenPerson(other.id)}>
                    <Avatar person={other} size="sm" />
                    <span className="link-text">
                      <span className="link-name">{fullName(other)}</span>
                      <span className="muted small">{l.relation}</span>
                    </span>
                  </button>
                  <TrashDeleteButton label={`Unlink ${fullName(other)}`} className="row-delete" onClick={() => onUnlink(other.id)} />
                </li>
              );
            })}
          </ul>
        </DetailSection>

        <DetailSection icon={<NotebookPen size={17} />} title="Notes" count={person.notes.length} action={<SectionHeadAction label="Edit notes" icon={editIcon} onClick={() => onEdit('notes')} />}>
          <form
            className="note-add"
            onSubmit={(e) => {
              e.preventDefault();
              const text = noteText.trim();
              if (!text) return;
              onAddNote(text);
              setNoteText('');
            }}
          >
            <textarea
              className="hp-input"
              rows={2}
              maxLength={4000}
              placeholder="What did you talk about?"
              aria-label="New note"
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
            />
            <button type="submit" className="secondary-btn" disabled={!noteText.trim()}>
              Add
            </button>
          </form>
          <ul className="note-list">
            {notes.map((n) => (
              <li key={n.id} className="note-row">
                <button type="button" className="note-open" onClick={() => onEditNote(n)} aria-label="Edit note">
                  <span className="note-meta muted small">{noteDate(n.at)}</span>
                  <span className="note-text pre-line">{n.text}</span>
                </button>
                <TrashDeleteButton label="Delete note" className="row-delete" onClick={() => onDeleteNote(n.id)} />
              </li>
            ))}
          </ul>
        </DetailSection>
      </DetailSections>
    </ModalSheet>
  );
}
