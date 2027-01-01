import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { EmptyMatches, applyListQuery } from '@hp/shared';
import { JOURNAL_KINDS, journalSearchText, lastTakenLabel, type JournalEntry, type JournalKind } from '../lib/journal';
import { journalRow } from '../lib/dayCards';
import {
  colorClass,
  daySummaryText,
  entriesForDays,
  glance,
  JOURNAL_PERIODS,
  monthGrid,
  periodDays,
  stepAnchor,
  toggleKind,
  type JournalPeriod,
} from '../lib/journalView';
import { dayOfMonth, formatDay, formatLongDay, formatWeekRange, parseDayKey, shortWeekday, startOfWeek } from '../lib/dates';
import { Segmented } from './Segmented';

const CHIP_LABELS: Record<JournalKind, string> = { medication: 'Medications', thoughts: 'Thoughts', note: 'Notes' };
const WEEKDAY_HEADS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface JournalViewProps {
  today: string;
  filter: readonly JournalKind[];
  onFilterChange: (filter: JournalKind[]) => void;
  /** Every entry, oldest first. */
  entries: readonly JournalEntry[];
  /** Entries grouped by day. */
  index: Map<string, JournalEntry[]>;
  /** A new object each time an entry is added: show that day. */
  jumpTo: { day: string } | null;
  onOpen: (entry: JournalEntry, trigger: HTMLElement) => void;
  /** Header search text. Lists matching entries from every day. */
  query: string;
}

/** Distinct colors for a day's dots, so a day with five doses of one medication shows one dot. */
function dotClasses(list: readonly JournalEntry[]): string[] {
  return [...new Set(list.map(colorClass))];
}

const Dots: React.FC<{ list: readonly JournalEntry[] }> = ({ list }) => (
  <span className="jr-dots" aria-hidden="true">
    {dotClasses(list).map((c) => (
      <span key={c} className={`jr-dot ${c}`} />
    ))}
  </span>
);

function periodLabel(period: JournalPeriod, anchor: string, today: string): string {
  if (period === 'day') return formatDay(anchor, today);
  if (period === 'week') return formatWeekRange(startOfWeek(anchor), today);
  return parseDayKey(anchor).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

/** The Journal tab: Day, Week, and Month views of every entry, with type filters and an At a glance summary. */
export const JournalView: React.FC<JournalViewProps> = ({ today, filter, onFilterChange, entries, index, jumpTo, onOpen, query }) => {
  const [period, setPeriod] = useState<JournalPeriod>('day');
  const [anchor, setAnchor] = useState(jumpTo?.day ?? today);
  useEffect(() => {
    if (!jumpTo) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
    setAnchor(jumpTo.day);
    setPeriod('day');
  }, [jumpTo]);
  const [glanceOpen, setGlanceOpen] = useState(false);
  const searching = query.trim() !== '';

  const days = useMemo(() => periodDays(period, anchor), [period, anchor]);
  const shown = useMemo(() => entriesForDays(index, days, filter), [index, days, filter]);
  const summary = useMemo(() => glance(shown, entries), [shown, entries]);
  const matches = useMemo(
    () =>
      searching
        ? applyListQuery(
            entries.filter((e) => filter.includes(e.kind)),
            { query, textOf: journalSearchText, compare: (a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0) }
          )
        : [],
    [entries, filter, query, searching]
  );

  const openDay = (day: string) => {
    setAnchor(day);
    setPeriod('day');
  };

  const entryRow = (e: JournalEntry, withDay: boolean) => {
    const row = journalRow(e);
    const day = withDay ? `${formatDay(e.date, today)}, ` : '';
    return (
      <li key={e.id} className="entry-row">
        <button
          type="button"
          className="entry-main entry-edit day-row journal-row"
          aria-label={`Open ${row.title}, ${day}${row.time}`}
          onClick={(ev) => onOpen(e, ev.currentTarget)}
        >
          <span className="journal-row-line">
            <span className={`jr-dot ${colorClass(e)}`} aria-hidden="true" />
            <span className="entry-name">
              {row.mood && <span aria-hidden="true">{row.mood} </span>}
              {row.title}
              {e.kind === 'medication' && e.dose && <span className="muted"> · {e.dose}</span>}
            </span>
            <span className="entry-kcal journal-time">
              {withDay ? `${formatDay(e.date, today)}, ` : ''}
              {row.time}
            </span>
          </span>
        </button>
      </li>
    );
  };

  const kindChips = (
    <div className="chip-row" role="group" aria-label="Show these types">
      {JOURNAL_KINDS.map((k) => {
        const on = filter.includes(k.key);
        return (
          <button
            key={k.key}
            type="button"
            className={`chip jr-chip ${on ? 'is-active' : ''}`}
            aria-pressed={on}
            onClick={() => onFilterChange(toggleKind(filter, k.key))}
          >
            {CHIP_LABELS[k.key]}
          </button>
        );
      })}
    </div>
  );

  if (searching) {
    return (
      <div className="view journal-view">
        <h2 className="view-title">Journal</h2>
        {kindChips}
        {matches.length === 0 ? (
          <EmptyMatches listName="journal entries" />
        ) : (
          <section className="card" aria-label="Matching entries">
            <ul className="entry-list">{matches.map((e) => entryRow(e, true))}</ul>
          </section>
        )}
      </div>
    );
  }

  const isCurrent = days.includes(today);

  return (
    <div className="view journal-view">
      <h2 className="view-title">Journal</h2>

      <Segmented<JournalPeriod>
        label="View"
        hideLabel
        value={period}
        onChange={setPeriod}
        options={JOURNAL_PERIODS.map((p) => ({ value: p.key, label: p.label }))}
      />

      <div className="jr-nav">
        <button type="button" className="secondary-btn icon-btn" aria-label={`Previous ${period}`} onClick={() => setAnchor(stepAnchor(period, anchor, -1))}>
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <h3 className="jr-nav-title" aria-live="polite">
          {periodLabel(period, anchor, today)}
        </h3>
        <button type="button" className="secondary-btn icon-btn" aria-label={`Next ${period}`} onClick={() => setAnchor(stepAnchor(period, anchor, 1))}>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
        <button type="button" className="secondary-btn" disabled={isCurrent} onClick={() => setAnchor(today)}>
          Today
        </button>
      </div>

      {kindChips}

      {period === 'day' && (
        <section className="card" aria-label={`Entries for ${formatLongDay(anchor, today)}`}>
          {shown.length === 0 ? (
            <p className="meal-empty">No entries. Tap + to add one.</p>
          ) : (
            <ul className="entry-list">{shown.map((e) => entryRow(e, false))}</ul>
          )}
        </section>
      )}

      {period === 'week' && (
        <section className="card" aria-label="This week">
          <ul className="jr-week">
            {days.map((day) => {
              const list = entriesForDays(index, [day], filter);
              const text = daySummaryText(list);
              return (
                <li key={day}>
                  <button
                    type="button"
                    className={`jr-week-row ${day === today ? 'is-today' : ''}`}
                    aria-label={`${formatLongDay(day, today)}: ${text || 'no entries'}`}
                    onClick={() => openDay(day)}
                  >
                    <span className="jr-week-day">
                      {shortWeekday(day)} {dayOfMonth(day)}
                    </span>
                    <Dots list={list} />
                    <span className="muted small jr-week-text">{text}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {period === 'month' && (
        <section className="card jr-month" aria-label={periodLabel('month', anchor, today)}>
          <div className="jr-grid jr-grid-head" aria-hidden="true">
            {WEEKDAY_HEADS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          {monthGrid(anchor).map((row, i) => (
            <div key={i} className="jr-grid">
              {row.map((day, j) => {
                if (!day) return <span key={j} className="jr-cell is-blank" aria-hidden="true" />;
                const list = entriesForDays(index, [day], filter);
                const text = daySummaryText(list);
                return (
                  <button
                    key={day}
                    type="button"
                    className={`jr-cell ${day === today ? 'is-today' : ''}`}
                    aria-label={`${formatLongDay(day, today)}: ${text || 'no entries'}`}
                    onClick={() => openDay(day)}
                  >
                    <span className="jr-cell-num">{dayOfMonth(day)}</span>
                    <Dots list={list} />
                  </button>
                );
              })}
            </div>
          ))}
        </section>
      )}

      <section className="card meal-card" aria-labelledby="glance-title">
        <div className="meal-head">
          <h3 className="meal-heading">
            <button
              type="button"
              className="summary-toggle meal-toggle"
              aria-expanded={glanceOpen}
              aria-controls="glance-body"
              onClick={() => setGlanceOpen((o) => !o)}
            >
              <span id="glance-title" className="meal-title">
                At a glance
              </span>
              <ChevronDown size={16} aria-hidden="true" className={`summary-chevron ${glanceOpen ? 'is-open' : ''}`} />
            </button>
          </h3>
        </div>
        {glanceOpen && (
          <div id="glance-body">
            {shown.length === 0 ? (
              <p className="meal-empty">Nothing in this {period}.</p>
            ) : (
              <ul className="jr-glance">
                {summary.medications.map((m) => (
                  <li key={m.key}>
                    <span className={`jr-dot ${colorClass(m.last)}`} aria-hidden="true" />
                    <span className="jr-glance-name">{m.name}</span>
                    <span className="muted small">
                      {m.count} {m.count === 1 ? 'time' : 'times'} · last taken {lastTakenLabel(m.last.at)}
                    </span>
                  </li>
                ))}
                {summary.thoughts > 0 && (
                  <li>
                    <span className="jr-dot jr-thoughts" aria-hidden="true" />
                    <span className="jr-glance-name">Thoughts</span>
                    <span className="muted small">{summary.thoughts}</span>
                  </li>
                )}
                {summary.notes > 0 && (
                  <li>
                    <span className="jr-dot jr-note" aria-hidden="true" />
                    <span className="jr-glance-name">Notes</span>
                    <span className="muted small">{summary.notes}</span>
                  </li>
                )}
              </ul>
            )}
          </div>
        )}
      </section>

      <p className="muted small">Entries are saved on this device only, so back them up. They never change your calories. Not medical advice.</p>
    </div>
  );
};
