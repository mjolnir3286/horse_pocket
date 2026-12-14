import { useState } from 'react';
import { ModalSheet } from '@hp/shared';
import {
  COLORS,
  FREQS,
  LOCATION_MAX,
  MAX_INTERVAL,
  NOTES_MAX,
  REMINDERS,
  TITLE_MAX,
  isValidDate,
  isValidTime,
  type Freq,
  type StallEvent,
} from '../lib/events';

export type FormMode = 'add' | 'edit' | 'copy';

export interface EventFormProps {
  mode: FormMode;
  initial: StallEvent;
  onSave: (event: StallEvent) => void;
  onDelete?: () => void;
  onClose: () => void;
}

const FREQ_LABELS: Record<Freq, string> = { hourly: 'Hourly', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' };

export function EventForm({ mode, initial, onSave, onDelete, onClose }: EventFormProps) {
  const [draft, setDraft] = useState<StallEvent>(initial);
  const [repeatOn, setRepeatOn] = useState(initial.repeat !== null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = <K extends keyof StallEvent>(key: K, value: StallEvent[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const freq: Freq = draft.repeat?.freq ?? 'monthly';
  const interval = draft.repeat?.interval ?? 1;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = draft.title.trim();
    if (!title) return setError('Give the event a title.');
    if (!isValidDate(draft.date)) return setError('Pick a date.');
    if (!isValidTime(draft.time)) return setError('Pick a time.');
    onSave({ ...draft, title, location: draft.location.trim(), repeat: repeatOn ? { freq, interval } : null });
  };

  return (
    <ModalSheet
      open
      onClose={onClose}
      kicker="Stall"
      title={mode === 'edit' ? 'Edit event' : 'Add event'}
      closeLabel="Close"
      closeButtonText="Cancel"
      className="event-sheet"
    >
      <form className="event-form" onSubmit={submit} noValidate>
        <label className="form-field">
          <span>Title</span>
          <input className="text-field" value={draft.title} maxLength={TITLE_MAX} autoFocus onChange={(e) => set('title', e.target.value)} />
        </label>
        <div className="form-row">
          <label className="form-field">
            <span>Date</span>
            <input className="text-field" type="date" value={draft.date} onChange={(e) => set('date', e.target.value)} />
          </label>
          <label className="form-field">
            <span>Time</span>
            <input className="text-field" type="time" value={draft.time} onChange={(e) => set('time', e.target.value)} />
          </label>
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
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_INTERVAL}
                value={interval}
                onChange={(e) => {
                  const n = Math.round(Number(e.target.value));
                  set('repeat', { freq, interval: Number.isFinite(n) ? Math.min(MAX_INTERVAL, Math.max(1, n)) : 1 });
                }}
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
        <label className="form-field">
          <span>Reminder</span>
          <select
            className="text-field"
            value={draft.reminder === null ? 'none' : String(draft.reminder)}
            onChange={(e) => set('reminder', e.target.value === 'none' ? null : Number(e.target.value))}
          >
            {REMINDERS.map((r) => (
              <option key={String(r.value)} value={r.value === null ? 'none' : String(r.value)}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="form-field color-field">
          <legend>Color</legend>
          <div className="color-options">
            {COLORS.map((c, i) => (
              <label key={c} className="color-option" style={{ '--swatch': c } as React.CSSProperties}>
                <input type="radio" name="color" value={c} checked={draft.color === c} onChange={() => set('color', c)} />
                <span className="visually-hidden">{`Color ${i + 1}`}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          {mode === 'edit' && onDelete && (
            confirmDelete ? (
              <button type="button" className="danger-btn" onClick={onDelete}>
                Delete event?
              </button>
            ) : (
              <button type="button" className="secondary-btn" onClick={() => setConfirmDelete(true)}>
                Delete
              </button>
            )
          )}
          <button type="submit" className="primary-btn">
            {mode === 'edit' ? 'Save' : 'Add event'}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
