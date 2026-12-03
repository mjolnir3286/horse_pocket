import React, { useMemo } from 'react';
import { CopyPlus, Plus, Target, Trash2 } from 'lucide-react';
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
  journal: { entries: readonly JournalEntry[]; dayEntries: readonly JournalEntry[] };
  onOpenJournal: (entry: JournalEntry, trigger: HTMLElement) => void;
  onAddToMeal: (meal: Meal) => void;
  onEdit: (entry: LogEntry, trigger: HTMLElement) => void;
  onDelete: (entry: LogEntry) => void;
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
  onDelete,
  onCopyToToday,
  onOpenProfile,
  pendingPlan,
  onLogPendingPlan,
  onDismissPendingPlan,
  query,
}) => {
  const isToday = date === today;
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
        return (
          <section key={meal.key} className="card meal-card" aria-labelledby={`meal-${meal.key}`}>
            <div className="meal-head">
              <h3 id={`meal-${meal.key}`} className="meal-title">
                {meal.label}
              </h3>
              <span className="meal-kcal">{list.length > 0 ? `${fmt(kcal)} kcal` : ''}</span>
              <button
                type="button"
                className="secondary-btn icon-btn"
                aria-label={`Add food to ${meal.label}`}
                onClick={() => onAddToMeal(meal.key)}
              >
                <Plus size={16} aria-hidden="true" />
              </button>
            </div>
            {list.length === 0 ? (
              <p className="meal-empty">Nothing logged.</p>
            ) : (
              <ul className="entry-list">
                {list.map((e) => (
                  <li key={e.id} className="entry-row">
                    <button
                      type="button"
                      className="entry-main entry-edit"
                      aria-label={`Edit ${e.name}`}
                      onClick={(ev) => onEdit(e, ev.currentTarget)}
                    >
                      <span className="entry-name">{e.name}</span>
                      <span className="entry-meta">
                        {e.amountText}
                        {e.nutrients.protein != null && ` · P ${fmt(e.nutrients.protein, 1)}`}
                        {e.nutrients.carbs != null && ` · C ${fmt(e.nutrients.carbs, 1)}`}
                        {e.nutrients.fat != null && ` · F ${fmt(e.nutrients.fat, 1)}`}
                      </span>
                    </button>
                    <span className="entry-kcal">{fmt(e.nutrients.calories)}</span>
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
                    <button
                      type="button"
                      className="ghost-btn icon-btn"
                      aria-label={`Remove ${e.name}`}
                      title="Remove"
                      onClick={() => onDelete(e)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })
      )}

      <JournalDayCard entries={journal.dayEntries} onOpen={onOpenJournal} />
    </div>
  );
};
