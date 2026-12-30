import { useId, useState } from 'react';
import { Plus, X } from 'lucide-react';
import {
  addDays,
  allTimeZones,
  dateTimeGroup,
  deviceZone,
  daysApart,
  flipDays,
  formatDate,
  formatInZone,
  isTimeZone,
  offsetLabel,
  parseDate,
  parseDateTime,
  weekday,
  weeksAndDays,
  zonedTimeToUtc,
} from '../../lib/datetime';
import { num } from '../../lib/format';
import type { CalculatorProps } from '../types';
import { Chips, CopyButton } from '../ui';
import { setInputs } from './shared';

type Mode = 'between' | 'add' | 'zones';
const MODES: readonly { id: Mode; label: string }[] = [
  { id: 'between', label: 'Days between' },
  { id: 'add', label: 'Add or subtract' },
  { id: 'zones', label: 'Time zones' },
];

const ZONES_MAX = 20;

function DateInput(props: { label: string; value: string; onChange: (v: string) => void; time?: boolean }) {
  const id = useId();
  return (
    <div className="hp-field">
      <label className="hp-field-label" htmlFor={id}>
        {props.label}
      </label>
      <input id={id} className="hp-input" type={props.time ? 'datetime-local' : 'date'} value={props.value} onChange={(e) => props.onChange(e.target.value)} />
    </div>
  );
}

function ZoneSelect(props: { label: string; value: string; onChange: (v: string) => void; zones: readonly string[] }) {
  const id = useId();
  return (
    <div className="hp-field">
      <label className="hp-field-label" htmlFor={id}>
        {props.label}
      </label>
      <select id={id} className="hp-input" value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        {props.zones.map((z) => (
          <option key={z} value={z}>
            {z.replace(/_/g, ' ')}
          </option>
        ))}
      </select>
    </div>
  );
}

function Out({ label, value, showToast, primary }: { label: string; value: string; showToast: CalculatorProps['showToast']; primary?: boolean }) {
  return primary ? (
    <div className="out-primary">
      <span className="out-label">{label}</span>
      <div className="out-primary-line">
        <strong className="out-big">{value}</strong>
        <CopyButton text={value} showToast={showToast} label={`Copy ${label}`} />
      </div>
    </div>
  ) : (
    <div className="out-row finance-out">
      <span className="out-label">{label}</span>
      <span className="out-value">{value}</span>
      <CopyButton text={value} showToast={showToast} label={`Copy ${label}`} />
    </div>
  );
}

const plural = (n: number, word: string) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;

/** Days between two dates, adding or subtracting days, and a time in Zulu and other time zones. */
export function DateTimeCalculator({ data, update, award, showToast }: CalculatorProps) {
  const saved = data.inputs.datetime ?? {};
  const mode: Mode = MODES.some((m) => m.id === saved.mode) ? (saved.mode as Mode) : 'between';
  const set = (patch: Record<string, string>) => {
    setInputs(update, 'datetime', patch);
    award('first-calc');
  };
  const [adding, setAdding] = useState('');
  const zones = allTimeZones();

  const start = parseDate(saved.start);
  const end = parseDate(saved.end);
  const from = parseDate(saved.from);
  const daysText = saved.days ?? '';
  // Keep a Subtract choice saved by this PR's earlier build.
  const shownDays = saved.sign === 'minus' && daysText && !daysText.startsWith('-') ? '-' + daysText : daysText;
  const daysNum = num(shownDays);

  const local = deviceZone();
  const sourceZone = saved.zone && isTimeZone(saved.zone) ? saved.zone : local;
  const when = parseDateTime(saved.when);
  const extraZones = Object.keys(saved)
    .filter((k) => /^zone\d+$/.test(k))
    .sort((a, b) => Number(a.slice(4)) - Number(b.slice(4)))
    .map((k) => ({ key: k, zone: saved[k] }))
    .filter((z) => isTimeZone(z.zone));

  let body;
  if (mode === 'between') {
    const days = start && end ? daysApart(start, end) : null;
    const wd = days === null ? null : weeksAndDays(days);
    body = (
      <>
        <div className="card form-grid">
          <DateInput label="Start date" value={saved.start ?? ''} onChange={(v) => set({ start: v })} />
          <DateInput label="End date" value={saved.end ?? ''} onChange={(v) => set({ end: v })} />
        </div>
        <div className="results" aria-live="polite">
          {days === null ? (
            <p className="muted small">Pick both dates.</p>
          ) : (
            <div className="card out-card">
              <Out label="Days" value={Math.abs(days).toLocaleString('en-US')} showToast={showToast} primary />
              <Out label="Weeks and days" value={`${plural(wd!.weeks, 'week')}, ${plural(wd!.days, 'day')}`} showToast={showToast} />
            </div>
          )}
        </div>
      </>
    );
  } else if (mode === 'add') {
    const whole = daysNum !== null && Number.isInteger(daysNum);
    const result = from && whole ? addDays(from, daysNum) : null;
    body = (
      <>
        <div className="card form-grid">
          <DateInput label="Date" value={saved.from ?? ''} onChange={(v) => set({ from: v })} />
          <div className="base-row">
            <div className="hp-field">
              <label className="hp-field-label" htmlFor="dt-days">
                Days
              </label>
              <input id="dt-days" className="hp-input" type="text" inputMode="numeric" autoComplete="off" maxLength={10} value={shownDays} onChange={(e) => set({ days: e.target.value, sign: '' })} />
            </div>
            <button type="button" className="secondary-btn sign-btn" aria-label="Change sign of days" title="Change sign" onClick={() => set({ days: flipDays(shownDays), sign: '' })}>
              ±
            </button>
          </div>
        </div>
        <div className="results" aria-live="polite">
          {daysText.trim() && !whole && (
            <p className="hp-form-error" role="alert">
              Days must be a whole number.
            </p>
          )}
          {!from || !whole ? (
            !daysText.trim() || whole ? <p className="muted small">Pick a date and enter the days.</p> : null
          ) : result && result.y >= 1 && result.y <= 9999 ? (
            <div className="card out-card">
              <Out label="Date" value={formatDate(result)} showToast={showToast} primary />
              <Out label="Weekday" value={weekday(result)} showToast={showToast} />
            </div>
          ) : (
            <p className="hp-form-error" role="alert">
              That date is out of range.
            </p>
          )}
        </div>
      </>
    );
  } else {
    const dst = saved.dst !== '0';
    const zoned = when ? zonedTimeToUtc(when, sourceZone, dst) : null;
    const row = (zone: string, label: string, key?: string) =>
      zoned && (
        <div key={key ?? zone} className="out-row finance-out">
          <span className="out-label">
            {label}
            <small className="zone-offset"> {offsetLabel(zoned.ms, zone)}</small>
          </span>
          <span className="out-value">{formatInZone(zoned.ms, zone)}</span>
          <CopyButton text={formatInZone(zoned.ms, zone)} showToast={showToast} label={`Copy ${label}`} />
          {key && (
            <button
              type="button"
              className="ghost-btn icon-btn"
              aria-label={`Remove ${label}`}
              title="Remove"
              onClick={() =>
                update((d) => {
                  const next = { ...d.inputs.datetime };
                  delete next[key];
                  return { ...d, inputs: { ...d.inputs, datetime: next } };
                })
              }
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      );
    body = (
      <>
        <div className="card form-grid zone-form">
          <DateInput label="Date and time" time value={saved.when ?? ''} onChange={(v) => set({ when: v, dst: '1' })} />
          <ZoneSelect label="Time zone" value={sourceZone} zones={zones.includes(sourceZone) ? zones : [sourceZone, ...zones]} onChange={(v) => set({ zone: v, dst: '1' })} />
          {zoned?.note === 'repeated' && (
            <label className="dst-switch">
              <input type="checkbox" role="switch" checked={dst} onChange={(e) => set({ dst: e.target.checked ? '1' : '0' })} />
              <span>DST</span>
            </label>
          )}
        </div>
        <div className="results" aria-live="polite">
          {!zoned ? (
            <p className="muted small">Pick a date and time.</p>
          ) : (
            <div className="card out-card">
              <Out label="Date-time group" value={dateTimeGroup(zoned.ms)} showToast={showToast} primary />
              <Out label="Zulu (UTC)" value={formatInZone(zoned.ms, 'UTC')} showToast={showToast} />
              {row(local, `Local (${local.replace(/_/g, ' ')})`)}
              {extraZones.map((z) => row(z.zone, z.zone.replace(/_/g, ' '), z.key))}
            </div>
          )}
        </div>
        {extraZones.length < ZONES_MAX && (
          <div className="card zone-add">
            <ZoneSelect label="Add a time zone" value={adding} zones={['', ...zones.filter((z) => !extraZones.some((e) => e.zone === z))]} onChange={setAdding} />
            <button
              type="button"
              className="secondary-btn icon-btn"
              aria-label="Add time zone"
              title="Add time zone"
              disabled={!adding}
              onClick={() => {
                let n = 0;
                while (saved[`zone${n}`] !== undefined) n++;
                set({ [`zone${n}`]: adding });
                setAdding('');
              }}
            >
              <Plus size={17} aria-hidden="true" />
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <Chips label="Date and time mode" items={MODES} active={mode} onPick={(id) => set({ mode: id })} />
      {body}
    </>
  );
}
