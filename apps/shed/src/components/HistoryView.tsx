import React, { useMemo, useState } from 'react';
import { ChevronDown, CopyPlus, Plus, Target } from 'lucide-react';
import { EmptyMatches, applyListQuery } from '@hp/shared';
import { byNameQuery } from '../lib/listSearch';
import type { EnergyResult } from '../lib/energy';
import { sumNutrients, type Nutrients } from '../lib/nutrition';
import { MEALS, type LogEntry, type Meal } from '../lib/storage';
import { formatDay, formatLongDay } from '../lib/dates';
import type { HistoryBounds } from '../lib/history';
import type { DaySummary } from '../lib/plan';
import type { PlanEntry } from '../lib/storage';
import type { WaterSettings } from '../lib/water';
import { HistoryStrip } from './HistoryStrip';
import { foodRow, isCardOpen, showJournalCard, type DayCardKey, type OpenCards } from '../lib/dayCards';
import type { JournalEntry } from '../lib/journal';
import { JournalDayCard } from './JournalDayCard';
import { LastTakenCard } from './LastTakenCard';
import { PlanPrompt } from './PlanPrompt';
import { WaterCard } from './WaterCard';

interface HistoryViewProps {
  today: string;
  date: string;
  onDateChange: (date: string) => void;
  onStepWeek: (deltaWeeks: number) => void;
  bounds: HistoryBounds;
  /** Totals for the days of the shown week only. */
  weekSummaries: Map<string, DaySummary>;
  entries: LogEntry[];
  energy: EnergyResult | null;
  water: { settings: WaterSettings; flOz: number };
  onWaterAdjust: (deltaFlOz: number) => void;
  onWaterToggleCollapsed: () => void;
  /** The Journal. `entries` is every visible entry (empty when it is off) and `dayEntries` is the shown day's. */
  journal: { enabled: boolean; entries: readonly JournalEntry[]; dayEntries: readonly JournalEntry[] };
  onOpenJournal: (entry: JournalEntry, trigger: HTMLElement) => void;
  onAddToMeal: (meal: Meal) => void;
  onEdit: (entry: LogEntry, trigger: HTMLElement) => void;
  onCopyToToday: (entry: LogEntry) => void;
  onOpenProfile: () => void;
  /** Planned meals from the last past planned day, still waiting for an answer. */
  pendingPlan: { day: string; items: PlanEntry[] } | null;
  onLogPendingPlan: (items: PlanEntry[]) => void;
  onDismissPendingPlan: () => void;
  /** Header search text. Filters this day's logged foods as you type. */
  query: string;
}

const fmt = (n: number | null, digits = 0) =>
  n == null ? '–' : n.toLocaleString(undefined, { maximumFractionDigits: digits });

export function MacroSummary({ totals }: { totals: Nutrients }) {
  const p = totals.protein ?? 0;
  const c = totals.carbs ?? 0;
  const f = totals.fat ?? 0;
  const kcal = p * 4 + c * 4 + f * 9;
  const pct = (v: number) => (kcal > 0 ? Math.round((v / kcal) * 100) : 0);
  const items = [
    { key: 'protein', label: 'Protein', grams: p, share: pct(p * 4) },
    { key: 'carbs', label: 'Carbs', grams: c, share: pct(c * 4) },
    { key: 'fat', label: 'Fat', grams: f, share: pct(f * 9) },
  ];
  return (
    <div className="macro-grid">
      {items.map((m) => (
        <div key={m.key} className={`macro-cell macro-${m.key}`}>
          <span className="macro-label">{m.label}</span>
          <span className="macro-value">{fmt(m.grams, 1)} g</span>
          <span className="macro-share" aria-label={`${m.share} percent of calories from ${m.label.toLowerCase()}`}>
            {m.share}%
          </span>
        </div>
      ))}
    </div>
  );
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  today,
  date,
  onDateChange,
  onStepWeek,
  bounds,
  weekSummaries,
  entries,
  energy,
  water,
  onWaterAdjust,
  onWaterToggleCollapsed,
  journal,
  onOpenJournal,
  onAddToMeal,
  onEdit,
  onCopyToToday,
  onOpenProfile,
  pendingPlan,
  onLogPendingPlan,
  onDismissPendingPlan,
  query,
}) => {
  const isToday = date === today;
  const [openCards, setOpenCards] = useState<OpenCards>({});
  const toggleCard = (key: DayCardKey) => setOpenCards((o) => ({ ...o, [key]: !isCardOpen(o, key, false) }));
  const totals = useMemo(() => sumNutrients(entries.map((e) => e.nutrients)), [entries]);
  const visible = useMemo(() => applyListQuery(entries, byNameQuery(query)), [entries, query]);
  const searching = query.trim() !== '';
  const eaten = totals.calories ?? 0;
  const target = energy?.target ?? null;
  const remaining = target != null ? target - eaten : null;
  const progress = target ? Math.min(1, eaten / target) : 0;
  const over = remaining != null && remaining < 0;

  return (
    <div className="view">
      {pendingPlan && (
        <PlanPrompt today={today} day={pendingPlan.day} items={pendingPlan.items} onLog={onLogPendingPlan} onDismiss={onDismissPendingPlan} />
      )}

      <LastTakenCard entries={journal.entries} onOpen={onOpenJournal} />

      <HistoryStrip
        today={today}
        date={date}
        bounds={bounds}
        summaries={weekSummaries}
        target={target}
        onSelect={onDateChange}
        onStepWeek={onStepWeek}
      />

      <div className="history-day-head">
        <h2 className="day-title" aria-live="polite">
          {formatDay(date, today)}
        </h2>
        {formatDay(date, today) !== formatLongDay(date, today) && <span className="muted small">{formatLongDay(date, today)}</span>}
      </div>

      <section className="card summary-card" aria-label="Calories">
        <div className="summary-top">
          <div>
            <p className="summary-kicker">Eaten</p>
            <p className="summary-big">
              {fmt(eaten)} <span className="summary-unit">kcal</span>
            </p>
          </div>
          {target != null ? (
            <div className="summary-right">
              <p className="summary-kicker">{over ? 'Over' : 'Left'}</p>
              <p className={`summary-big ${over ? 'is-over' : ''}`}>{fmt(Math.abs(remaining!))}</p>
              <p className="summary-target">of {fmt(target)} target</p>
            </div>
          ) : (
            <button type="button" className="secondary-btn" onClick={onOpenProfile}>
              <Target size={15} aria-hidden="true" />
              Set a target
            </button>
          )}
        </div>
        {target != null && (
          <div
            className={`progress ${over ? 'is-over' : ''}`}
            role="progressbar"
            aria-label="Calories eaten against target"
            aria-valuemin={0}
            aria-valuemax={target}
            aria-valuenow={Math.round(eaten)}
          >
            <div className="progress-fill" style={{ width: `${progress * 100}%` }} />
          </div>
        )}
        <MacroSummary totals={totals} />
        <p className="summary-extra">
          Fiber {fmt(totals.fiber, 1)} g · Sugars {fmt(totals.sugar, 1)} g · Sodium {fmt(totals.sodium)} mg
        </p>
      </section>

      {water.settings.show && (
        <WaterCard settings={water.settings} flOz={water.flOz} onAdjust={onWaterAdjust} onToggleCollapsed={onWaterToggleCollapsed} />
      )}

      {searching && entries.length > 0 && visible.length === 0 ? (
        <EmptyMatches listName="History" />
      ) : (
        MEALS.map((meal) => {
          const list = visible.filter((e) => e.meal === meal.key);
          if (searching && list.length === 0) return null;
          const kcal = list.reduce((s, e) => s + (e.nutrients.calories ?? 0), 0);
          const open = isCardOpen(openCards, meal.key, searching);
          const listId = `meal-list-${meal.key}`;
          return (
            <section key={meal.key} className="card meal-card" aria-labelledby={`meal-${meal.key}`}>
              <div className="meal-head">
                <h3 className="meal-heading">
                  <button
                    type="button"
                    className="summary-toggle meal-toggle"
                    aria-expanded={open}
                    aria-controls={listId}
                    onClick={() => toggleCard(meal.key)}
                  >
                    <span id={`meal-${meal.key}`} className="meal-title">
                      {meal.label}
                    </span>
                    <span className="meal-kcal">{list.length > 0 ? `${fmt(kcal)} kcal` : ''}</span>
                    <ChevronDown size={16} aria-hidden="true" className={`summary-chevron ${open ? 'is-open' : ''}`} />
                  </button>
                </h3>
                <button
                  type="button"
                  className="secondary-btn icon-btn"
                  aria-label={`Add food to ${meal.label}`}
                  onClick={() => onAddToMeal(meal.key)}
                >
                  <Plus size={16} aria-hidden="true" />
                </button>
              </div>
              {open && (
                <div id={listId}>
                  {list.length === 0 ? (
                    <p className="meal-empty">Nothing logged.</p>
                  ) : (
                    <ul className="entry-list">
                      {list.map((e) => {
                        const row = foodRow(e);
                        return (
                          <li key={e.id} className="entry-row">
                            <button
                              type="button"
                              className="entry-main entry-edit day-row"
                              aria-label={`Open ${e.name}, ${row.calories} kcal`}
                              onClick={(ev) => onEdit(e, ev.currentTarget)}
                            >
                              <span className="entry-name">{row.name}</span>
                              <span className="entry-kcal">{row.calories}</span>
                            </button>
                            {!isToday && (
                              <button
                                type="button"
                                className="ghost-btn icon-btn"
                                aria-label={`Add ${e.name} to today`}
                                title="Add to today"
                                onClick={() => onCopyToToday(e)}
                              >
                                <CopyPlus size={16} aria-hidden="true" />
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </section>
          );
        })
      )}

      {!searching && showJournalCard(journal.enabled, journal.dayEntries) && (
        <JournalDayCard
          entries={journal.dayEntries}
          allEntries={journal.entries}
          open={isCardOpen(openCards, 'journal', false)}
          onToggle={() => toggleCard('journal')}
          onOpen={onOpenJournal}
        />
      )}
    </div>
  );
};
