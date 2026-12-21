import { useState } from 'react';
import { CalendarPlus, Copy, MapPin, Repeat as RepeatIcon, Share2 } from 'lucide-react';
import { ModalSheet, TrashDeleteButton } from '@hp/shared';
import { buildIcs, googleCalendarUrl, icsFileName } from '../lib/calendar';
import { formatListed, isDueSoon, repeatLabel, type Listed, type StallEvent } from '../lib/events';

interface EventListProps {
  items: Listed[];
  empty: string;
  openedAt: Date;
  highlightDueSoon: boolean;
  /** False on History, whose past one-off events don't get an Add to calendar button. */
  showCalendar?: boolean;
  /** Omitted on History: past events can't be edited (#404). */
  onEdit?: (event: StallEvent) => void;
  /** History only: delete a past event from its row, since it can't be opened for editing. */
  onDelete?: (event: StallEvent) => void;
  onCopy: (event: StallEvent) => void;
  /** An event was added to Google Calendar or shared/downloaded as `.ics`, for achievements (#327). */
  onCalendar?: () => void;
}

function icsFile(event: StallEvent): File {
  return new File([buildIcs(event)], icsFileName(event.title), { type: 'text/calendar;charset=utf-8' });
}

function downloadIcs(event: StallEvent) {
  const url = URL.createObjectURL(icsFile(event));
  const a = document.createElement('a');
  a.href = url;
  a.download = icsFileName(event.title);
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** True when the phone can share a calendar file, so the user can pick any calendar app. */
function canShareIcs(event: StallEvent): boolean {
  try {
    return typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [icsFile(event)] });
  } catch {
    return false;
  }
}

/** Opens the share panel with the .ics file, or downloads it when sharing files isn't supported. Cancelling the share does nothing. */
async function addToCalendar(event: StallEvent): Promise<boolean> {
  if (!canShareIcs(event)) {
    downloadIcs(event);
    return true;
  }
  try {
    await navigator.share({ files: [icsFile(event)] });
    return true;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return false;
    downloadIcs(event);
    return true;
  }
}

export function EventList({ items, empty, openedAt, highlightDueSoon, showCalendar = true, onEdit, onDelete, onCopy, onCalendar }: EventListProps) {
  const [calendarFor, setCalendarFor] = useState<StallEvent | null>(null);
  if (items.length === 0) return <p className="muted">{empty}</p>;
  return (
    <>
      <ul className="event-list">
        {items.map(({ event, when }) => {
          const due = highlightDueSoon && isDueSoon({ event, when }, openedAt);
          return (
            <li key={event.id} className={`event-card${due ? ' due-soon' : ''}`} style={{ '--event-color': event.color } as React.CSSProperties}>
              {onEdit ? (
                <button type="button" className="event-main" onClick={() => onEdit(event)} aria-label={`Edit ${event.title}`}>
                  <span className="event-title">{event.title}</span>
                  <span className="event-when">
                    {formatListed({ event, when })}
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
              ) : (
                <div className="event-main event-main-static">
                  <span className="event-title">{event.title}</span>
                  <span className="event-when">
                    {formatListed({ event, when })}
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
                </div>
              )}
              <div className="event-actions">
                <button type="button" className="ghost-btn icon-btn copy-icon-btn" aria-label={`Copy ${event.title}`} title="Copy" onClick={() => onCopy(event)}>
                  <Copy size={16} aria-hidden="true" />
                </button>
                {onDelete && <TrashDeleteButton className="row-delete" label={`Delete ${event.title}`} onClick={() => onDelete(event)} />}
                {showCalendar && (
                  <button
                    type="button"
                    className="secondary-btn pill-btn"
                    aria-label={`Add ${event.title} to calendar`}
                    onClick={() => setCalendarFor(event)}
                  >
                    <CalendarPlus size={14} aria-hidden="true" />
                    Add to calendar
                  </button>
                )}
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
          dismissStyle="x"
          className="calendar-sheet"
        >
          <div className="calendar-options">
            <a
              className="secondary-btn"
              href={googleCalendarUrl(calendarFor)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                setCalendarFor(null);
                onCalendar?.();
              }}
            >
              <CalendarPlus size={16} aria-hidden="true" /> Add to Google Calendar
            </a>
            <button type="button" className="secondary-btn" onClick={() => void addToCalendar(calendarFor).then((done) => done && onCalendar?.())}>
              {canShareIcs(calendarFor) ? <Share2 size={16} aria-hidden="true" /> : <CalendarPlus size={16} aria-hidden="true" />}
              Add to Device Calendar (.ics)
            </button>
          </div>
        </ModalSheet>
      )}
    </>
  );
}
