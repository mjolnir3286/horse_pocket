import React from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { dayOfMonth, formatDay, formatLongDay, formatWeekRange, shortWeekday, startOfWeek, weekDays } from '../lib/dates';
import type { HistoryBounds } from '../lib/history';
import type { DaySummary } from '../lib/plan';

interface HistoryStripProps {
  today: string;
  date: string;
  bounds: HistoryBounds;
  /** Totals for the days of the shown week only. */
  summaries: Map<string, DaySummary>;
  target: number | null;
  onSelect: (date: string) => void;
  onStepWeek: (deltaWeeks: number) => void;
}

const fmtCellKcal = (kcal: number) => {
  const rounded = Math.round(kcal);
  return rounded >= 10000 ? `${Math.round(rounded / 1000)}k` : String(rounded);
};

/** Week navigation for History: step by week, tap a day, jump to today, or pick any day from the first logged day on. */
export const HistoryStrip: React.FC<HistoryStripProps> = ({ today, date, bounds, summaries, target, onSelect, onStepWeek }) => {
  const weekStart = startOfWeek(date);

  return (
    <>
      <div className="week-nav">
        <button
          type="button"
          className="secondary-btn icon-btn"
          aria-label="Previous week"
          disabled={weekStart <= bounds.minWeekStart}
          onClick={() => onStepWeek(-1)}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <h2 className="week-title" aria-live="polite">
          {formatWeekRange(weekStart, today)}
        </h2>
        <button
          type="button"
          className="secondary-btn icon-btn"
          aria-label="Next week"
          disabled={weekStart >= bounds.maxWeekStart}
          onClick={() => onStepWeek(1)}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
        <label className="secondary-btn icon-btn date-jump" title="Pick a day">
          <CalendarDays size={17} aria-hidden="true" />
          <input
            type="date"
            className="date-jump-input"
            aria-label="Pick a day"
            min={bounds.minDay}
            max={bounds.maxDay}
            value={date}
            onChange={(e) => {
              const picked = e.target.value;
              if (picked >= bounds.minDay && picked <= bounds.maxDay) onSelect(picked);
            }}
          />
        </label>
        {date !== today && (
          <button type="button" className="secondary-btn day-today-btn" onClick={() => onSelect(today)}>
            Today
          </button>
        )}
      </div>

      <section className="card week-card" aria-label="Week calendar">
        <div className="week-grid" role="group" aria-label="Days in week">
          {weekDays(weekStart).map((d) => {
            const inRange = d >= bounds.minDay && d <= bounds.maxDay;
            const summary = summaries.get(d);
            const kcal = summary?.kcal ?? 0;
            const hasItems = (summary?.count ?? 0) > 0;
            const over = target != null && hasItems && kcal > target;
            const fillPct = target && hasItems ? Math.min(100, (kcal / target) * 100) : hasItems ? 100 : 0;
            const state = d > today ? 'not yet' : !inRange ? 'before your first entry' : hasItems ? `${Math.round(kcal)} kcal eaten` : 'nothing logged';
            const dayLabel = formatDay(d, today);
            const longLabel = formatLongDay(d, today);
            const label = dayLabel === longLabel ? dayLabel : `${dayLabel}, ${longLabel}`;
            return (
              <button
                key={d}
                type="button"
                disabled={!inRange}
                aria-pressed={d === date}
                aria-label={`${label}, ${state}`}
                className={['week-cell', d === date ? 'is-selected' : '', d === today ? 'is-today' : '', !inRange ? 'is-outside' : ''].filter(Boolean).join(' ')}
                onClick={() => onSelect(d)}
              >
                <span className="week-cell-dow">{shortWeekday(d)}</span>
                <span className="week-cell-num">{dayOfMonth(d)}</span>
                <span className={`week-cell-kcal ${over ? 'is-over' : ''}`}>{inRange && hasItems ? fmtCellKcal(kcal) : '–'}</span>
                <span className="week-cell-bar" aria-hidden="true">
                  {inRange && hasItems && <span className={`week-cell-fill ${over ? 'is-over' : ''}`} style={{ width: `${fillPct}%` }} />}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
};
