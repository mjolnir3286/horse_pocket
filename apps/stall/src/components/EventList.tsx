import { useState } from 'react';
import { CalendarPlus, Copy, Download, MapPin, Repeat as RepeatIcon } from 'lucide-react';
import { ModalSheet } from '@hp/shared';
import { buildIcs, googleCalendarUrl, icsFileName } from '../lib/calendar';
import { formatWhen, isDueSoon, repeatLabel, type Listed, type StallEvent } from '../lib/events';

interface EventListProps {
  items: Listed[];
  empty: string;
  openedAt: Date;
  highlightDueSoon: boolean;
  onEdit: (event: StallEvent) => void;
  onCopy: (event: StallEvent) => void;
}

function downloadIcs(event: StallEvent) {
  const blob = new Blob([buildIcs(event)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = icsFileName(event.title);
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function EventList({ items, empty, openedAt, highlightDueSoon, onEdit, onCopy }: EventListProps) {
  const [calendarFor, setCalendarFor] = useState<StallEvent | null>(null);
  if (items.length === 0) return <p className="muted">{empty}</p>;
  return (
    <>
      <ul className="event-list">
        {items.map(({ event, when }) => {
          const due = highlightDueSoon && isDueSoon(when, openedAt);
          return (
            <li key={event.id} className={`event-card${due ? ' due-soon' : ''}`} style={{ '--event-color': event.color } as React.CSSProperties}>
              <button type="button" className="event-main" onClick={() => onEdit(event)} aria-label={`Edit ${event.title}`}>
                <span className="event-title">{event.title}</span>
                <span className="event-when">
                  {formatWhen(when)}
                  {due && <span className="due-badge">Due soon</span>}
                </span>
                {event.repeat && (
                  <span className="event-meta muted small">
                    <RepeatIcon size={13} aria-hidden="true" /> {repeatLabel(event.repeat)}
                  </span>
                )}
                {event.location && (
                  <span className="event-meta muted small">
                    <MapPin size={13} aria-hidden="true" /> {event.location}
                  </span>
                )}
              </button>
              <div className="event-actions">
                <button type="button" className="secondary-btn icon-btn" aria-label={`Copy ${event.title}`} title="Copy" onClick={() => onCopy(event)}>
                  <Copy size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="secondary-btn pill-btn"
                  aria-label={`Add ${event.title} to calendar`}
                  onClick={() => setCalendarFor(event)}
                >
                  <CalendarPlus size={14} aria-hidden="true" />
                  Add to calendar
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {calendarFor && (
        <ModalSheet
          open
          onClose={() => setCalendarFor(null)}
          kicker="Add to calendar"
          title={calendarFor.title}
          closeLabel="Close"
          intro="Your calendar app keeps the event from here. Changes you make in Stall later don't change it there."
        >
          <div className="calendar-options">
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                downloadIcs(calendarFor);
                setCalendarFor(null);
              }}
            >
              <Download size={16} aria-hidden="true" /> Download .ics file
            </button>
            <a
              className="secondary-btn"
              href={googleCalendarUrl(calendarFor)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setCalendarFor(null)}
            >
              <CalendarPlus size={16} aria-hidden="true" /> Open in Google Calendar
            </a>
            <p className="muted small">The reminder is included in the .ics file. Google Calendar uses its own default reminder.</p>
          </div>
        </ModalSheet>
      )}
    </>
  );
}
