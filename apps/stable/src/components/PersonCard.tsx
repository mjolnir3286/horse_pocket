import { useId, useState, type ReactNode } from 'react';
import { CalendarDays, Check, ChevronDown, IdCard, Info, Link2, Mail, MapPin, NotebookPen, Pencil, Phone } from 'lucide-react';
import { ModalSheet, TrashDeleteButton } from '@hp/shared';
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

/**
 * One collapsible section of the title card. Starts closed, like the Help sections, with a count on its
 * header. The section's icon-only action (edit, or link for Connections) sits on the header line.
 */
function Section({ icon, title, count, action, children }: { icon: ReactNode; title: string; count: number; action?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  return (
    <section className="help-section person-section">
      <div className="person-section-head">
        <button type="button" className="help-section-toggle person-section-toggle" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((o) => !o)}>
          <span className="person-section-title">
            <span className="person-section-icon" aria-hidden="true">
              {icon}
            </span>
            {title}
            <span className="count-badge" aria-label={`${count} ${count === 1 ? 'item' : 'items'}`}>
              {count}
            </span>
          </span>
          <ChevronDown size={18} className={`help-chevron${open ? ' is-open' : ''}`} aria-hidden="true" />
        </button>
        {action}
      </div>
      <div id={bodyId} role="region" hidden={!open} className="help-section-body person-section-body">
        {children}
      </div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="info-row">
      <span className="info-label">{label}</span>
      <span className="info-value">{children}</span>
    </div>
  );
}

const telHref = (value: string) => 'tel:' + value.replace(/[^\d+*#,;]/g, '');

/** The compact icon button on a section's header line. Doesn't open or close the section. */
function HeadAction({ label, icon, onClick }: { label: string; icon: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      className="ghost-btn icon-btn section-head-action"
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {icon}
    </button>
  );
}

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

      <div className="person-sections">
        <Section icon={<IdCard size={17} />} title="Details" count={detailCount} action={<HeadAction label="Edit details" icon={editIcon} onClick={() => onEdit('details')} />}>
          {detailCount === 0 && <p className="muted small">No details yet.</p>}
          {person.phones.map((p, i) => (
            <Row key={'p' + i} label={p.label}>
              <a className="contact-link" href={telHref(p.value)}>
                <Phone size={14} aria-hidden="true" />
                {p.value}
              </a>
            </Row>
          ))}
          {person.emails.map((p, i) => (
            <Row key={'e' + i} label={p.label}>
              <a className="contact-link" href={'mailto:' + p.value}>
                <Mail size={14} aria-hidden="true" />
                {p.value}
              </a>
            </Row>
          ))}
          {person.address && (
            <Row label="Home">
              <span className="contact-link plain">
                <MapPin size={14} aria-hidden="true" />
                <span className="pre-line">{person.address}</span>
              </span>
            </Row>
          )}
        </Section>

        <Section icon={<Info size={17} />} title="Info" count={infoRows.length} action={<HeadAction label="Edit info" icon={editIcon} onClick={() => onEdit('info')} />}>
          {infoRows.length === 0 && <p className="muted small">No info yet.</p>}
          {infoRows.map(({ def, value }) => (
            <Row key={def.id} label={def.name}>
              <span className="pre-line">{value}</span>
            </Row>
          ))}
        </Section>

        <Section icon={<CalendarDays size={17} />} title="Important dates" count={dateCount} action={<HeadAction label="Edit important dates" icon={editIcon} onClick={() => onEdit('dates')} />}>
          {person.birthday && <Row label="Birthday">{dateLine(person.birthday, 'birthday')}</Row>}
          {dateRows.map(({ def, date }) => (
            <Row key={def.id} label={def.name}>
              {dateLine(date, 'date', def.name)}
            </Row>
          ))}
          <Row label="Check in">
            {CADENCES.find((c) => c.key === person.cadence)?.label}
            {due && <span className="muted small"> · {whenText(due, today, 'checkin')}</span>}
          </Row>
          <Row label="Last check-in">{person.lastCheckIn ? formatDate(person.lastCheckIn) : 'Not yet'}</Row>
          <div className="section-actions">
            <button type="button" className="primary-btn" onClick={onCheckIn}>
              <Check size={16} aria-hidden="true" />
              Checked in today
            </button>
          </div>
        </Section>

        <Section icon={<Link2 size={17} />} title="Connections" count={connectionCount} action={<HeadAction label="Link people" icon={<Link2 size={16} aria-hidden="true" />} onClick={() => onEdit('connections')} />}>
          {person.relationshipToMe && <Row label={`To ${meLabel(meName)}`}>{person.relationshipToMe}</Row>}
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
        </Section>

        <Section icon={<NotebookPen size={17} />} title="Notes" count={person.notes.length} action={<HeadAction label="Edit notes" icon={editIcon} onClick={() => onEdit('notes')} />}>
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
        </Section>
      </div>
    </ModalSheet>
  );
}
