import type { ReactNode } from 'react';
import { CalendarClock, CalendarPlus, Copy, MapPin, NotebookPen, Pencil, Repeat as RepeatIcon, Share2, Trash2 } from 'lucide-react';
import { ActionMenu, DetailRow, DetailSection, DetailSections, ModalSheet } from '@hp/shared';
import { formatListed, isAllDay, isDueSoon, repeatLabel, type Listed, type StallEvent } from '../lib/events';

interface EventDetailsModalProps {
  item: Listed;
  openedAt: Date;
  /** False on History: past events can't be edited (#404) or added to a calendar. */
  upcoming: boolean;
  onClose: () => void;
  onEdit: (event: StallEvent) => void;
  onCopy: (event: StallEvent) => void;
  onShare: (event: StallEvent) => void;
  onCalendar: (event: StallEvent) => void;
  onDelete: (event: StallEvent) => void;
  /** The Save file / Share chooser, when sharing this event. */
  shareChooser?: ReactNode;
}

/** An event's details card, like Shed's food card and Stable's person card: pinned header with Edit, Copy, Share, a ⋯ menu and the circle X. */
export function EventDetailsModal({ item, openedAt, upcoming, onClose, onEdit, onCopy, onShare, onCalendar, onDelete, shareChooser }: EventDetailsModalProps) {
  const { event } = item;
  const due = upcoming && isDueSoon(item, openedAt);
  const allDay = isAllDay(event);
  return (
    <ModalSheet
      open
      onClose={onClose}
      kicker="Event"
      title={event.title}
      closeLabel="Close card"
      dismissStyle="x"
      className="event-details-card"
      headerActions={
        <>
          {upcoming && (
            <button type="button" className="ghost-btn icon-btn" aria-label={'Edit ' + event.title} title="Edit" onClick={() => onEdit(event)}>
              <Pencil size={16} aria-hidden="true" />
            </button>
          )}
          <button type="button" className="ghost-btn icon-btn" aria-label={'Copy ' + event.title} title="Copy" onClick={() => onCopy(event)}>
            <Copy size={16} aria-hidden="true" />
          </button>
          <button type="button" className="ghost-btn icon-btn" aria-label={'Share ' + event.title} title="Share" onClick={() => onShare(event)}>
            <Share2 size={16} aria-hidden="true" />
          </button>
          <ActionMenu
            label={'More actions for ' + event.title}
            items={[
              ...(upcoming ? [{ label: 'Add to calendar', icon: CalendarPlus, onSelect: () => onCalendar(event) }] : []),
              { label: 'Delete', icon: Trash2, danger: true, onSelect: () => onDelete(event) },
            ]}
          />
        </>
      }
    >
      {shareChooser}
      <div className="event-details-hero" style={{ '--event-color': event.color } as React.CSSProperties}>
        <span className="event-color-dot" aria-hidden="true" />
        <span className="event-details-when">{formatListed(item)}</span>
        {due && <span className="due-badge">Due soon</span>}
      </div>
      <DetailSections>
        <DetailSection icon={<CalendarClock size={17} />} title="When" count={allDay ? 1 : 2} defaultOpen>
          <DetailRow label="Starts">{formatListed({ event, when: item.when })}</DetailRow>
          <DetailRow label="All day">{allDay ? 'Yes' : 'No'}</DetailRow>
        </DetailSection>
        <DetailSection icon={<RepeatIcon size={17} />} title="Repeat" count={event.repeat ? 1 : 0} defaultOpen>
          <DetailRow label="Repeat">{event.repeat ? repeatLabel(event.repeat) : 'Does not repeat'}</DetailRow>
        </DetailSection>
        {event.location && (
          <DetailSection icon={<MapPin size={17} />} title="Location" count={1} defaultOpen>
            <DetailRow label="Location">{event.location}</DetailRow>
          </DetailSection>
        )}
        {event.notes && (
          <DetailSection icon={<NotebookPen size={17} />} title="Notes" count={1} defaultOpen>
            <p className="event-details-notes">{event.notes}</p>
          </DetailSection>
        )}
      </DetailSections>
    </ModalSheet>
  );
}
