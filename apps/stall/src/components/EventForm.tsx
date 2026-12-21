import { useId, useState } from 'react';
import { FullScreenView, TrashDeleteButton } from '@hp/shared';
import {
  COLORS,
  FREQS,
  LOCATION_MAX,
  MAX_INTERVAL,
  NOTES_MAX,
  intervalFieldText,
  intervalFromField,
  typedInterval,
  TITLE_MAX,
  endBeforeStart,
  isValidDate,
  isValidTime,
  titleSuggestions,
  type Freq,
  type StallEvent,
} from '../lib/events';

export type FormMode = 'add' | 'edit' | 'copy';

export interface EventFormProps {
  mode: FormMode;
  initial: StallEvent;
  /** Saved events, used for title suggestions. */
  events: StallEvent[];
  onSave: (event: StallEvent) => void;
  onDelete?: () => void;
  onClose: () => void;
}

/** Names for the event colors, in the same order as COLORS. */
const COLOR_NAMES = ['Blue', 'Teal', 'Orange', 'Pink', 'Purple', 'Green', 'Red', 'Sky blue'];

/** Compact color picker like Bleat's tag color picker: a native dropdown showing the chosen color as a dot. */
function ColorSelect({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  // A saved color outside the palette stays selectable, so editing the event doesn't change it.
  const colors = COLORS.includes(value) ? COLORS : [value, ...COLORS];
  return (
    <span className="event-color">
      <span className="event-color-dot" style={{ background: value }} aria-hidden="true" />
      <select className="event-color-select" value={value} aria-label="Color" onChange={(e) => onChange(e.target.value)}>
        {colors.map((c) => (
          <option key={c} value={c}>
            {COLOR_NAMES[COLORS.indexOf(c)] ?? 'Current color'}
          </option>
        ))}
      </select>
    </span>
  );
}

const FREQ_LABELS: Record<Freq, string> = { hourly: 'Hourly', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' };

export function EventForm({ mode, initial, events, onSave, onDelete, onClose }: EventFormProps) {
  const [draft, setDraft] = useState<StallEvent>(initial);
  const [repeatOn, setRepeatOn] = useState(initial.repeat !== null);
  // An event saved with no time is all-day. The checkbox is the only way to make one all-day now.
  const [allDay, setAllDay] = useState(initial.time === '');
  const [error, setError] = useState<string | null>(null);
  const listId = useId();
  const formId = useId();
  const set = <K extends keyof StallEvent>(key: K, value: StallEvent[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const freq: Freq = draft.repeat?.freq ?? 'monthly';
  const [intervalText, setIntervalText] = useState(() => intervalFieldText(draft.repeat?.interval ?? 1));
  const interval = intervalFromField(intervalText);
  const suggestions = mode === 'edit' ? [] : titleSuggestions(events, draft.title);

  /** Typing a title; picking a suggestion also fills location and notes from that event when they are empty. */
  const changeTitle = (title: string) =>
    setDraft((d) => {
      const picked = suggestions.find((s) => s.title.trim().toLowerCase() === title.trim().toLowerCase());
      if (!picked || mode === 'edit') return { ...d, title };
      return {
        ...d,
        title,
        location: d.location.trim() ? d.location : picked.location,
        notes: d.notes.trim() ? d.notes : picked.notes,
      };
    });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = draft.title.trim();
    if (!title) return setError('Give the event a title.');
    if (!isValidDate(draft.date)) return setError('Pick a date.');
    if (!allDay && !isValidTime(draft.time)) return setError(draft.time === '' ? 'Pick a time, or check All day.' : 'Pick a valid time.');
    if (draft.endDate !== '' && !isValidDate(draft.endDate)) return setError('Pick a valid end date, or leave it empty.');
    if (!allDay && draft.endTime !== '' && !isValidTime(draft.endTime)) return setError('Pick a valid end time, or leave it empty.');
    const next = { ...draft, title, time: allDay ? '' : draft.time, location: draft.location.trim(), endTime: allDay ? '' : draft.endTime, repeat: repeatOn ? { freq, interval } : null };
    if (endBeforeStart(next)) return setError("The end can't be before the start.");
    onSave(next);
  };

  return (
    <FullScreenView
      open
      onClose={onClose}
      kicker="Stall"
      title={mode === 'edit' ? 'Edit event' : 'Add event'}
      className="event-view"
      footer={
        <div className="hp-form-actions">
          {mode === 'edit' && onDelete && <TrashDeleteButton label="Delete event" onClick={onDelete} />}
          <span className="hp-form-spacer" />
          <button type="button" className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form={formId} className="primary-btn">
            {mode === 'edit' ? 'Save' : 'Add event'}
          </button>
        </div>
      }
    >
      <form id={formId} className="event-form" onSubmit={submit} noValidate>
        <label className="form-field">
          <span>Title</span>
          <input
            className="text-field"
            value={draft.title}
            maxLength={TITLE_MAX}
            autoFocus
            autoComplete="off"
            list={mode === 'edit' ? undefined : listId}
            onChange={(e) => changeTitle(e.target.value)}
          />
          {mode !== 'edit' && (
            <datalist id={listId}>
              {suggestions.map((s) => (
                <option key={s.id} value={s.title} />
              ))}
            </datalist>
          )}
        </label>
        <div className="form-row">
          <label className="form-field">
            <span>Date</span>
            <input className="text-field" type="date" value={draft.date} onChange={(e) => set('date', e.target.value)} />
          </label>
          {!allDay && (
            <label className="form-field">
              <span>Time</span>
              <input className="text-field" type="time" value={draft.time} onChange={(e) => set('time', e.target.value)} />
            </label>
          )}
        </div>
        <label className="check-row">
          <input type="checkbox" checked={allDay} onChange={(e) => { setAllDay(e.target.checked); setError(null); }} />
          <span>All day</span>
        </label>
        <div className="form-row">
          <label className="form-field">
            <span>End date (optional)</span>
            <input className="text-field" type="date" value={draft.endDate} min={draft.date} onChange={(e) => set('endDate', e.target.value)} />
          </label>
          {!allDay && (
            <label className="form-field">
              <span>End time (optional)</span>
              <input className="text-field" type="time" value={draft.endTime} onChange={(e) => set('endTime', e.target.value)} />
            </label>
          )}
        </div>
        <div className="form-row repeat-row">
          <label className="form-field">
            <span>Repeat</span>
            <select
              className="text-field"
              value={repeatOn ? freq : 'none'}
              onChange={(e) => {
                const v = e.target.value;
                setRepeatOn(v !== 'none');
                if (v !== 'none') set('repeat', { freq: v as Freq, interval });
              }}
            >
              <option value="none">Doesn't repeat</option>
              {FREQS.map((f) => (
                <option key={f} value={f}>
                  {FREQ_LABELS[f]}
                </option>
              ))}
            </select>
          </label>
          {repeatOn && (
            <label className="form-field interval-field">
              <span>Every</span>
              <input
                className="text-field"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={String(MAX_INTERVAL).length}
                placeholder="1"
                value={intervalText}
                onChange={(e) => setIntervalText(typedInterval(e.target.value))}
              />
            </label>
          )}
        </div>
        <label className="form-field">
          <span>Location (optional)</span>
          <input className="text-field" value={draft.location} maxLength={LOCATION_MAX} onChange={(e) => set('location', e.target.value)} />
        </label>
        <label className="form-field">
          <span>Notes (optional)</span>
          <textarea className="text-field notes-field" value={draft.notes} maxLength={NOTES_MAX} onChange={(e) => set('notes', e.target.value)} />
        </label>
        <div className="form-field color-field">
          <span>Color</span>
          <ColorSelect value={draft.color} onChange={(c) => set('color', c)} />
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </FullScreenView>
  );
}
