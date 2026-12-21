import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { FilterChips, ModalSheet } from '@hp/shared';
import { bookById } from '../lib/books';
import { parseReference, type Ref } from '../lib/bible';
import { childrenOf, figureById, type Figure } from '../lib/figures';
import { LINEAGE, laneRows } from '../lib/lineage';
import { ERAS, type Era, type TimelineEvent } from '../lib/timeline';
import { Emblem } from './Emblem';
import { RefChip } from './RefChip';

type Mode = 'events' | 'lineage';
type Testament = 'all' | 'OT' | 'NT';

interface Props {
  onOpen: (ref: Ref) => void;
  onViewEvent: () => void;
  onViewFigure: () => void;
}

/** Timeline: Events (eras along a spine) or Lineage (generations of names). Eras start collapsed. */
export function TimelineTab({ onOpen, onViewEvent, onViewFigure }: Props) {
  const [mode, setMode] = useState<Mode>('events');
  const [event, setEvent] = useState<{ era: Era; event: TimelineEvent } | null>(null);
  const [figure, setFigure] = useState<Figure | null>(null);

  const openRef = (ref: Ref) => {
    setEvent(null);
    setFigure(null);
    onOpen(ref);
  };

  return (
    <section className="view timeline" aria-labelledby="timeline-title">
      <h2 id="timeline-title" className="view-title">
        Timeline
      </h2>
      <div className="segmented" role="group" aria-label="Timeline view">
        {(['events', 'lineage'] as const).map((m) => (
          <button key={m} type="button" className={`segmented-btn${mode === m ? ' active' : ''}`} aria-pressed={mode === m} onClick={() => setMode(m)}>
            {m === 'events' ? 'Events' : 'Lineage'}
          </button>
        ))}
      </div>

      {mode === 'events' ? (
        <EventsView
          onPick={(era, ev) => {
            setEvent({ era, event: ev });
            onViewEvent();
          }}
        />
      ) : (
        <LineageView
          onPick={(f) => {
            setFigure(f);
            onViewFigure();
          }}
        />
      )}

      <ModalSheet open={event !== null} onClose={() => setEvent(null)} kicker={event?.era.title ?? ''} title={event?.event.title ?? ''} className="title-card-sheet" dismissStyle="x">
        {event && (
          <div className="title-card">
            <div className="title-card-emblem">
              <Emblem id={event.event.emblem} size={64} />
            </div>
            <p className="date-pill">{event.event.date}</p>
            <p>{event.event.summary}</p>
            {event.event.figures.length > 0 && (
              <div className="name-list" aria-label="People">
                {event.event.figures.map((n) => (
                  <span key={n} className="name-tag">
                    {n}
                  </span>
                ))}
              </div>
            )}
            <div className="ref-chips" aria-label="Scripture">
              {event.event.refs.map((r) => (
                <RefChip key={r} refValue={r} onOpen={openRef} />
              ))}
            </div>
          </div>
        )}
      </ModalSheet>

      <ModalSheet open={figure !== null} onClose={() => setFigure(null)} kicker={figure?.era ?? ''} title={figure?.name ?? ''} className="title-card-sheet" dismissStyle="x">
        {figure && <FigureCard figure={figure} onPick={setFigure} onOpen={openRef} />}
      </ModalSheet>
    </section>
  );
}

// ---------- Events ----------

function matchesFilter(ev: TimelineEvent, filter: string): boolean {
  const q = filter.trim().toLowerCase();
  if (!q) return true;
  if (ev.title.toLowerCase().includes(q)) return true;
  if (ev.figures.some((f) => f.toLowerCase().includes(q))) return true;
  return ev.refs.some((r) => {
    const ref = parseReference(r);
    const book = ref ? bookById(ref.bookId) : undefined;
    return !!book && (book.name.toLowerCase().includes(q) || book.short.toLowerCase().startsWith(q));
  });
}

function EventsView({ onPick }: { onPick: (era: Era, ev: TimelineEvent) => void }) {
  const [testament, setTestament] = useState<Testament>('all');
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const filtering = filter.trim() !== '';

  const eras = useMemo(
    () =>
      ERAS.filter((e) => testament === 'all' || e.testament === testament)
        .map((era) => ({ era, events: era.events.filter((ev) => matchesFilter(ev, filter)) }))
        .filter((e) => !filtering || e.events.length > 0),
    [testament, filter, filtering]
  );

  return (
    <>
      <div className="timeline-filters">
        <FilterChips<Testament>
          label="Testament"
          options={[
            { value: 'all', label: 'All' },
            { value: 'OT', label: 'OT' },
            { value: 'NT', label: 'NT' },
          ]}
          value={testament}
          onChange={setTestament}
        />
        <input
          className="hp-input timeline-filter"
          type="search"
          placeholder="Person or book"
          aria-label="Filter by person or book"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>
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
                  <Emblem id={era.emblem} size={26} />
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
                        <span className="event-emblem">
                          <Emblem id={ev.emblem} size={22} />
                        </span>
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

// ---------- Lineage ----------

function LineageView({ onPick }: { onPick: (f: Figure) => void }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  return (
    <ol className="spine lineage">
      {LINEAGE.map((group) => {
        const expanded = open.has(group.id);
        const count = new Set(group.lanes.flatMap((l) => l.ids)).size;
        return (
          <li key={group.id} className={`spine-era${expanded ? ' is-open' : ''}`}>
            <button
              type="button"
              className="era-node"
              aria-expanded={expanded}
              onClick={() =>
                setOpen((prev) => {
                  const next = new Set(prev);
                  if (next.has(group.id)) next.delete(group.id);
                  else next.add(group.id);
                  return next;
                })
              }
            >
              <span className="era-emblem lineage-dot" aria-hidden="true" />
              <span className="era-text">
                <span className="era-title">{group.title}</span>
                <span className="muted small">{group.span}</span>
              </span>
              <span className="era-count muted small">{count}</span>
              <ChevronDown size={16} className={`toc-chevron${expanded ? ' is-open' : ''}`} aria-hidden="true" />
            </button>
            {expanded && (
              <div className="lineage-lanes">
                {group.lanes.map((lane, li) => (
                  <div key={li} className={`lane lane-${lane.kind}`}>
                    {lane.label && <p className="lane-label muted small">{lane.label}</p>}
                    {laneRows(lane).map((row, ri) => (
                      <div key={ri} className="lane-row-wrap">
                        {ri > 0 && lane.kind !== 'set' && <span className="lane-connector" aria-hidden="true" />}
                        <div className="lane-row">
                          {row.map((f) => (
                            <button key={f.id} type="button" className="name-pill" onClick={() => onPick(f)}>
                              {f.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function FigureCard({ figure, onPick, onOpen }: { figure: Figure; onPick: (f: Figure) => void; onOpen: (ref: Ref) => void }) {
  const parents = (figure.parents ?? []).map((p) => figureById(p)).filter((f): f is Figure => !!f);
  const children = childrenOf(figure.id);
  return (
    <div className="title-card">
      {figure.life && <p className="date-pill">{figure.life}</p>}
      <p>{figure.note}</p>
      {parents.length > 0 && (
        <div className="relations">
          <span className="relations-label muted small">Parents</span>
          {parents.map((p) => (
            <button key={p.id} type="button" className="name-pill" onClick={() => onPick(p)}>
              {p.name}
            </button>
          ))}
        </div>
      )}
      {children.length > 0 && (
        <div className="relations">
          <span className="relations-label muted small">Children</span>
          {children.map((c) => (
            <button key={c.id} type="button" className="name-pill" onClick={() => onPick(c)}>
              {c.name}
            </button>
          ))}
        </div>
      )}
      <div className="ref-chips" aria-label="Scripture">
        {figure.refs.map((r) => (
          <RefChip key={r} refValue={r} onOpen={onOpen} />
        ))}
      </div>
    </div>
  );
}
