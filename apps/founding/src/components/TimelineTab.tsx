import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Landmark } from 'lucide-react';
import { FilterChips, ModalSheet } from '@hp/shared';
import { FOUNDERS, founderRole, type Charter, type Founder } from '../lib/founders';
import type { Ref } from '../lib/library';
import { ERAS, type Era, type TimelineEvent } from '../lib/timeline';
import { FounderDetails } from './FounderDetails';
import { RefChip } from './RefChip';

type Mode = 'events' | 'founders';
type Group = 'all' | Charter | 'authors';

interface Props {
  /** The Timeline tab's header search text. Filters Events and Founders as you type. */
  query: string;
  onOpen: (ref: Ref) => void;
  onViewEvent: () => void;
  onViewFounder: () => void;
}

/** Timeline: Events (eras along a spine) or Founders (a directory). Eras start collapsed. */
export function TimelineTab({ query, onOpen, onViewEvent, onViewFounder }: Props) {
  const [mode, setMode] = useState<Mode>('events');
  const [event, setEvent] = useState<{ era: Era; event: TimelineEvent } | null>(null);
  const [founder, setFounder] = useState<Founder | null>(null);

  const openRef = (ref: Ref) => {
    setEvent(null);
    setFounder(null);
    onOpen(ref);
  };

  return (
    <section className="view timeline" aria-labelledby="timeline-title">
      <h2 id="timeline-title" className="view-title">
        Timeline
      </h2>
      <div className="segmented" role="group" aria-label="Timeline view">
        {(['events', 'founders'] as const).map((m) => (
          <button key={m} type="button" className={`segmented-btn${mode === m ? ' active' : ''}`} aria-pressed={mode === m} onClick={() => setMode(m)}>
            {m === 'events' ? 'Events' : 'Founders'}
          </button>
        ))}
      </div>

      {mode === 'events' ? (
        <EventsView
          filter={query}
          onPick={(era, ev) => {
            setEvent({ era, event: ev });
            onViewEvent();
          }}
        />
      ) : (
        <FoundersView
          filter={query}
          onPick={(f) => {
            setFounder(f);
            onViewFounder();
          }}
        />
      )}

      <ModalSheet open={event !== null} onClose={() => setEvent(null)} kicker={event?.era.title ?? ''} title={event?.event.title ?? ''} className="title-card-sheet" dismissStyle="x">
        {event && (
          <div className="title-card">
            <p className="date-pill">{event.event.date}</p>
            <p>{event.event.summary}</p>
            {event.event.people.length > 0 && (
              <div className="name-list" aria-label="People">
                {event.event.people.map((n) => (
                  <span key={n} className="name-tag">
                    {n}
                  </span>
                ))}
              </div>
            )}
            <div className="ref-chips" aria-label="Documents">
              {event.event.refs.map((r) => (
                <RefChip key={r.docId + '/' + r.sectionId} to={r} onOpen={openRef} />
              ))}
            </div>
          </div>
        )}
      </ModalSheet>

      <ModalSheet open={founder !== null} onClose={() => setFounder(null)} kicker={founder?.state ?? ''} title={founder?.name ?? ''} className="title-card-sheet" dismissStyle="x">
        {founder && (
          <div className="title-card">
            <FounderDetails founder={founder} onOpen={openRef} />
          </div>
        )}
      </ModalSheet>
    </section>
  );
}

// ---------- Events ----------

function matchesFilter(ev: TimelineEvent, filter: string): boolean {
  const q = filter.trim().toLowerCase();
  return !q || [ev.title, ev.date, ev.summary, ...ev.people].some((s) => s.toLowerCase().includes(q));
}

function EventsView({ filter, onPick }: { filter: string; onPick: (era: Era, ev: TimelineEvent) => void }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const filtering = filter.trim() !== '';
  const eras = useMemo(
    () => ERAS.map((era) => ({ era, events: era.events.filter((ev) => matchesFilter(ev, filter)) })).filter((e) => !filtering || e.events.length > 0),
    [filter, filtering]
  );

  return (
    <>
      {eras.length === 0 && <p className="hp-list-empty">No events match.</p>}
      <ol className="spine">
        {eras.map(({ era, events }) => {
          // While filtering, matching eras open on their own so the matches show.
          const expanded = filtering || open.has(era.id);
          return (
            <li key={era.id} className={`spine-era${expanded ? ' is-open' : ''}`}>
              <button
                type="button"
                className="era-node"
                aria-expanded={expanded}
                onClick={() =>
                  setOpen((prev) => {
                    const next = new Set(prev);
                    if (next.has(era.id)) next.delete(era.id);
                    else next.add(era.id);
                    return next;
                  })
                }
              >
                <span className="era-emblem">
                  <Landmark size={22} aria-hidden="true" />
                </span>
                <span className="era-text">
                  <span className="era-title">{era.title}</span>
                  <span className="muted small">{era.span}</span>
                </span>
                <span className="era-count muted small">{events.length}</span>
                <ChevronDown size={16} className={`toc-chevron${expanded ? ' is-open' : ''}`} aria-hidden="true" />
              </button>
              {expanded && (
                <ol className="spine-events">
                  {events.map((ev) => (
                    <li key={ev.id}>
                      <button type="button" className="event-pill" onClick={() => onPick(era, ev)}>
                        <span className="event-title">{ev.title}</span>
                        <span className="date-pill small">{ev.date}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

// ---------- Founders ----------

const GROUPS: { value: Group; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'declaration', label: 'Declaration' },
  { value: 'articles', label: 'Articles' },
  { value: 'constitution', label: 'Constitution' },
  { value: 'authors', label: 'Authors' },
];

function inGroup(f: Founder, group: Group): boolean {
  if (group === 'all') return true;
  if (group === 'authors') return f.wrote.length > 0;
  return f.signed.includes(group);
}

function FoundersView({ filter, onPick }: { filter: string; onPick: (f: Founder) => void }) {
  const [group, setGroup] = useState<Group>('all');
  const q = filter.trim().toLowerCase();
  const list = FOUNDERS.filter((f) => inGroup(f, group) && (!q || f.name.toLowerCase().includes(q) || f.state.toLowerCase().includes(q)));
  return (
    <>
      <div className="timeline-filters">
        <FilterChips<Group> label="Show" options={GROUPS} value={group} onChange={setGroup} />
      </div>
      {list.length === 0 ? (
        <p className="hp-list-empty">No founders match.</p>
      ) : (
        <ul className="founder-list">
          {list.map((f) => (
            <li key={f.id}>
              <button type="button" className="founder-row" onClick={() => onPick(f)}>
                <span className="founder-text">
                  <span className="founder-name">{f.name}</span>
                  <span className="muted small">
                    {f.state} · {founderRole(f)}
                  </span>
                </span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
