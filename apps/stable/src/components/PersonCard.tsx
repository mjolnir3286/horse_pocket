import { useId, useState, type ReactNode } from 'react';
import { CalendarDays, Check, ChevronDown, Gift, IdCard, Link2, Mail, MapPin, NotebookPen, Pencil, Phone, StickyNote } from 'lucide-react';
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
  type NoteKind,
  type Person,
  type PersonNote,
} from '../lib/people';
import { Avatar } from './Avatar';

/** One collapsible section of the title card. Starts closed, like the Help sections, with a count on its header. */
function Section({ icon, title, count, children }: { icon: ReactNode; title: string; count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  return (
    <section className="help-section person-section">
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

interface Props {
  person: Person;
  people: readonly Person[];
  today: Date;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onCheckIn: () => void;
  onOpenPerson: (id: string) => void;
  onLink: () => void;
  onUnlink: (otherId: string) => void;
  onAddNote: (kind: NoteKind, text: string) => void;
  onEditNote: (note: PersonNote) => void;
  onDeleteNote: (noteId: string) => void;
}

/** A person's title card: name, role and tags up top, then Details, Dates, Connections and Notes, all closed at first. */
export function PersonCard({ person, people, today, onClose, onEdit, onDelete, onCheckIn, onOpenPerson, onLink, onUnlink, onAddNote, onEditNote, onDeleteNote }: Props) {
  const [noteText, setNoteText] = useState('');
  const [noteKind, setNoteKind] = useState<NoteKind>('note');
  const name = fullName(person);
  const pill = cardPill(person, today);
  const due = checkInDue(person);

  const detailCount =
    person.phones.length + person.emails.length + [person.address, person.workplace, person.favorites, person.sizes, person.dietary].filter(Boolean).length;
  const dateCount = (person.birthday ? 1 : 0) + (person.anniversary ? 1 : 0) + person.dates.length + (person.cadence !== 'none' ? 1 : 0);
  const notes = [...person.notes].sort((a, b) => b.at.localeCompare(a.at));

  const dateLine = (value: string, kind: 'birthday' | 'anniversary' | 'date') => {
    const next = nextOccurrence(value, today);
    const years = next ? yearsOn(value, next) : null;
    const turning = years === null ? '' : kind === 'birthday' ? `, turns ${years}` : kind === 'anniversary' ? `, ${years} years` : '';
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

  return (
    <ModalSheet
      open
      onClose={onClose}
      kicker="Person"
      title={name}
      titleAside={
        <span className="card-title-actions">
          <button type="button" className="ghost-btn icon-btn" aria-label={`Edit ${name}`} title="Edit" onClick={onEdit}>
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
                  {t}
                </span>
              ))}
            </div>
          )}
          {pill && <span className={`date-pill${pill.due ? ' is-due' : ''}`}>{pill.text}</span>}
        </div>
      </div>

      <div className="person-sections">
        <Section icon={<IdCard size={17} />} title="Details" count={detailCount}>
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
            <Row label="Address">
              <span className="contact-link plain">
                <MapPin size={14} aria-hidden="true" />
                <span className="pre-line">{person.address}</span>
              </span>
            </Row>
          )}
          {person.workplace && <Row label="Workplace">{person.workplace}</Row>}
          {person.favorites && (
            <Row label="Favorites">
              <span className="pre-line">{person.favorites}</span>
            </Row>
          )}
          {person.sizes && <Row label="Sizes">{person.sizes}</Row>}
          {person.dietary && <Row label="Allergies and diet">{person.dietary}</Row>}
          <button type="button" className="ghost-btn section-action" onClick={onEdit}>
            <Pencil size={15} aria-hidden="true" />
            Edit details
          </button>
        </Section>

        <Section icon={<CalendarDays size={17} />} title="Dates" count={dateCount}>
          {person.birthday && <Row label="Birthday">{dateLine(person.birthday, 'birthday')}</Row>}
          {person.anniversary && <Row label="Anniversary">{dateLine(person.anniversary, 'anniversary')}</Row>}
          {person.dates.map((d) => (
            <Row key={d.id} label={d.label}>
              {dateLine(d.date, 'date')}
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
            <button type="button" className="ghost-btn" onClick={onEdit}>
              <Pencil size={15} aria-hidden="true" />
              Edit dates
            </button>
          </div>
        </Section>

        <Section icon={<Link2 size={17} />} title="Connections" count={person.links.length}>
          {person.links.length === 0 && <p className="muted small">Not linked to anyone yet.</p>}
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
          <button type="button" className="ghost-btn section-action" onClick={onLink}>
            <Link2 size={15} aria-hidden="true" />
            Link someone
          </button>
        </Section>

        <Section icon={<NotebookPen size={17} />} title="Notes" count={person.notes.length}>
          <form
            className="note-add"
            onSubmit={(e) => {
              e.preventDefault();
              const text = noteText.trim();
              if (!text) return;
              onAddNote(noteKind, text);
              setNoteText('');
            }}
          >
            <div className="note-kind" role="group" aria-label="Kind">
              <button type="button" className={noteKind === 'note' ? 'filter-chip active' : 'filter-chip'} aria-pressed={noteKind === 'note'} onClick={() => setNoteKind('note')}>
                <StickyNote size={14} aria-hidden="true" />
                Note
              </button>
              <button type="button" className={noteKind === 'gift' ? 'filter-chip active' : 'filter-chip'} aria-pressed={noteKind === 'gift'} onClick={() => setNoteKind('gift')}>
                <Gift size={14} aria-hidden="true" />
                Gift idea
              </button>
            </div>
            <textarea
              className="hp-input"
              rows={2}
              maxLength={4000}
              placeholder={noteKind === 'gift' ? 'Gift idea…' : 'What did you talk about?'}
              aria-label={noteKind === 'gift' ? 'New gift idea' : 'New note'}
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
                <button type="button" className="note-open" onClick={() => onEditNote(n)} aria-label={`Edit ${n.kind === 'gift' ? 'gift idea' : 'note'}`}>
                  <span className="note-meta muted small">
                    {n.kind === 'gift' ? <Gift size={13} aria-hidden="true" /> : <StickyNote size={13} aria-hidden="true" />}
                    {n.kind === 'gift' ? 'Gift idea' : 'Note'} · {new Date(n.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                  <span className="note-text pre-line">{n.text}</span>
                </button>
                <TrashDeleteButton label={`Delete ${n.kind === 'gift' ? 'gift idea' : 'note'}`} className="row-delete" onClick={() => onDeleteNote(n.id)} />
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </ModalSheet>
  );
}
