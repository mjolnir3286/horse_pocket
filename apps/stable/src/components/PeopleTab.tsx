import { Contact, UserPlus } from 'lucide-react';
import { EmptyMatches, FilterChips } from '@hp/shared';
import { cardPill, fullName, type Person } from '../lib/people';
import { Avatar } from './Avatar';

interface Props {
  people: readonly Person[];
  /** People after search and tag filter, already sorted. */
  shown: readonly Person[];
  tags: readonly string[];
  tag: string;
  onTagChange: (tag: string) => void;
  today: Date;
  onOpen: (id: string) => void;
  onAdd: () => void;
  onImport: () => void;
}

export function PeopleTab({ people, shown, tags, tag, onTagChange, today, onOpen, onAdd, onImport }: Props) {
  if (people.length === 0) {
    return (
      <section className="view" aria-labelledby="people-title">
        <h2 id="people-title" className="view-title">
          People
        </h2>
        <div className="card empty-start">
          <p>Add the people in your life, or bring them in from your contacts.</p>
          <div className="empty-actions">
            <button type="button" className="primary-btn" onClick={onAdd}>
              <UserPlus size={16} aria-hidden="true" />
              Add person
            </button>
            <button type="button" className="secondary-btn" onClick={onImport}>
              <Contact size={16} aria-hidden="true" />
              Import contacts
            </button>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className="view" aria-labelledby="people-title">
      <h2 id="people-title" className="view-title">
        People
      </h2>
      <FilterChips label="Filter by tag" options={[{ value: '', label: 'All' }, ...tags.map((t) => ({ value: t, label: t }))]} value={tag} onChange={onTagChange} />
      {shown.length === 0 ? (
        <EmptyMatches listName="People" />
      ) : (
        <ul className="people-list">
          {shown.map((p) => {
            const pill = cardPill(p, today);
            return (
              <li key={p.id}>
                <button type="button" className="person-row card" onClick={() => onOpen(p.id)}>
                  <Avatar person={p} />
                  <span className="person-row-text">
                    <span className="person-row-name">{fullName(p)}</span>
                    {p.role && <span className="person-row-role muted small">{p.role}</span>}
                    {(p.tags.length > 0 || pill) && (
                      <span className="tag-chips">
                        {p.tags.map((t) => (
                          <span key={t} className="tag-chip">
                            {t}
                          </span>
                        ))}
                        {pill && <span className={`date-pill${pill.due ? ' is-due' : ''}`}>{pill.text}</span>}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
