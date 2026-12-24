import { CalendarPlus, Copy, FileDown, MapPin, Pencil, Repeat as RepeatIcon, Share2, Trash2 } from 'lucide-react';
import { ActionMenu, type useMultiSelect } from '@hp/shared';
import { formatListed, isDueSoon, repeatLabel, type Listed, type StallEvent } from '../lib/events';

interface EventListProps {
  items: Listed[];
  empty: string;
  openedAt: Date;
  highlightDueSoon: boolean;
  /** False on History: past events can't be edited (#404) or added to a calendar. */
  upcoming: boolean;
  select: ReturnType<typeof useMultiSelect>;
  onOpen: (event: StallEvent) => void;
  onEdit: (event: StallEvent) => void;
  onCopy: (event: StallEvent) => void;
  onShare: (event: StallEvent) => void;
  onSave: (event: StallEvent) => void;
  onCalendar: (event: StallEvent) => void;
  onDelete: (event: StallEvent) => void;
}

/** Event cards: tap to open the details card, a ⋯ menu of actions, and touch-and-hold multi-select. */
export function EventList({ items, empty, openedAt, highlightDueSoon, upcoming, select, onOpen, onEdit, onCopy, onShare, onSave, onCalendar, onDelete }: EventListProps) {
  if (items.length === 0) return <p className="muted">{empty}</p>;
  return (
    <ul className="event-list">
      {items.map((item) => {
        const { event } = item;
        const due = highlightDueSoon && isDueSoon(item, openedAt);
        return (
          <li
            key={event.id}
            className={'event-card' + (due ? ' due-soon' : '')}
            style={{ '--event-color': event.color } as React.CSSProperties}
            {...select.itemProps(event.id)}
          >
            <button type="button" className="event-main" onClick={() => onOpen(event)} aria-label={'Details for ' + event.title}>
              <span className="event-title">{event.title}</span>
              <span className="event-when">
                {formatListed(item)}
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
              <ActionMenu
                label={'More actions for ' + event.title}
                items={[
                  ...(upcoming ? [{ label: 'Edit', icon: Pencil, onSelect: () => onEdit(event) }] : []),
                  { label: 'Copy', icon: Copy, onSelect: () => onCopy(event) },
                  { label: 'Share', icon: Share2, onSelect: () => onShare(event) },
                  { label: 'Save file', icon: FileDown, onSelect: () => onSave(event) },
                  ...(upcoming ? [{ label: 'Add to calendar', icon: CalendarPlus, onSelect: () => onCalendar(event) }] : []),
                  { label: 'Delete', icon: Trash2, danger: true, onSelect: () => onDelete(event) },
                ]}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
