import { useId, useState } from 'react';
import { dateParts, makeDate } from '../lib/people';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS_IN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Hides the visible label (the row already has one). */
  hideLabel?: boolean;
}

/**
 * A month, day and optional year picker, so birthdays work without a year. Emits `YYYY-MM-DD`,
 * `--MM-DD` without a year, or '' until both month and day are picked.
 */
export function DateField({ label, value, onChange, hideLabel = false }: Props) {
  const id = useId();
  const initial = dateParts(value);
  const [month, setMonth] = useState(initial ? String(initial.month) : '');
  const [day, setDay] = useState(initial ? String(initial.day) : '');
  const [year, setYear] = useState(initial?.year ? String(initial.year) : '');

  const emit = (m: string, d: string, y: string) => {
    if (!m || !d) {
      onChange('');
      return;
    }
    const yearNum = /^\d{4}$/.test(y) ? Number(y) : null;
    const month = Number(m);
    let dayNum = Number(d);
    if (yearNum !== null) dayNum = Math.min(dayNum, new Date(yearNum, month, 0).getDate());
    onChange(makeDate(yearNum, month, dayNum));
  };

  const maxDay = month ? DAYS_IN[Number(month) - 1] : 31;

  return (
    <fieldset className="hp-field date-field">
      <legend className={hideLabel ? 'visually-hidden' : 'hp-field-label'}>{label}</legend>
      <div className="date-field-row">
        <select
          id={id + '-m'}
          className="hp-input"
          aria-label={label + ' month'}
          value={month}
          onChange={(e) => {
            const m = e.target.value;
            const d = day && m && Number(day) > DAYS_IN[Number(m) - 1] ? String(DAYS_IN[Number(m) - 1]) : day;
            setMonth(m);
            setDay(d);
            emit(m, d, year);
          }}
        >
          <option value="">Month</option>
          {MONTHS.map((name, i) => (
            <option key={name} value={String(i + 1)}>
              {name}
            </option>
          ))}
        </select>
        <select
          className="hp-input"
          aria-label={label + ' day'}
          value={day}
          onChange={(e) => {
            setDay(e.target.value);
            emit(month, e.target.value, year);
          }}
        >
          <option value="">Day</option>
          {Array.from({ length: maxDay }, (_, i) => (
            <option key={i + 1} value={String(i + 1)}>
              {i + 1}
            </option>
          ))}
        </select>
        <input
          className="hp-input date-field-year"
          inputMode="numeric"
          maxLength={4}
          placeholder="Year"
          aria-label={label + ' year (optional)'}
          value={year}
          onChange={(e) => {
            const y = e.target.value.replace(/\D/g, '').slice(0, 4);
            setYear(y);
            emit(month, day, y);
          }}
        />
      </div>
    </fieldset>
  );
}
