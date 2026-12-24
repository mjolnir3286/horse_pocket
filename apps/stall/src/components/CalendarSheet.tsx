import { CalendarPlus, Share2 } from 'lucide-react';
import { ModalSheet } from '@hp/shared';
import { buildIcs, googleCalendarUrl, icsFileName } from '../lib/calendar';
import type { StallEvent } from '../lib/events';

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

/** The Add to calendar sheet: Google Calendar link, or share/download the .ics file. */
export function CalendarSheet({ event, onClose, onCalendar }: { event: StallEvent; onClose: () => void; onCalendar?: () => void }) {
  return (
    <ModalSheet open onClose={onClose} kicker="Add to calendar" title={event.title} closeLabel="Close" dismissStyle="x" className="calendar-sheet">
      <div className="calendar-options">
        <a
          className="secondary-btn"
          href={googleCalendarUrl(event)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            onClose();
            onCalendar?.();
          }}
        >
          <CalendarPlus size={16} aria-hidden="true" /> Add to Google Calendar
        </a>
        <button type="button" className="secondary-btn" onClick={() => void addToCalendar(event).then((done) => done && onCalendar?.())}>
          {canShareIcs(event) ? <Share2 size={16} aria-hidden="true" /> : <CalendarPlus size={16} aria-hidden="true" />}
          Add to Device Calendar (.ics)
        </button>
      </div>
    </ModalSheet>
  );
}
