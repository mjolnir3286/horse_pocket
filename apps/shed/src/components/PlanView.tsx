import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { EmptyMatches, TrashDeleteButton, applyListQuery, type NamedList } from '@hp/shared';
import { byNameQuery } from '../lib/listSearch';
import type { EnergyResult } from '../lib/energy';
import { sumNutrients } from '../lib/nutrition';
import { MEALS, type FoodItem, type LogEntry, type Meal, type PlanEntry } from '../lib/storage';
import {
  dayOfMonth,
  formatDay,
  formatLongDay,
  formatWeekRange,
  planBounds,
  shiftDay,
  shortWeekday,
  weekDays,
} from '../lib/dates';
import { summarizePlanByDate } from '../lib/plan';
import { PlanFoodModal } from './PlanFoodModal';

interface PlanViewProps {
  today: string;
  log: LogEntry[];
  plan: PlanEntry[];
  foods: FoodItem[];
  meals: readonly NamedList[];
  energy: EnergyResult | null;
  onOpenDay: (date: string) => void;
  onOpenAdd: () => void;
  onAddPlanItem: (item: Omit<PlanEntry, 'id' | 'createdAt'>) => void;
  onAddPlanMeal: (meal: NamedList, date: string, slot: Meal) => void;
  onDeletePlanItem: (item: PlanEntry) => void;
  onEatPlanItems: (items: PlanEntry[], targetDate: string) => void;
  /** Header search text. Filters this day's planned foods, and today's logged foods when that section is shown. */
  query: string;
}

const fmt = (n: number | null, digits = 0) =>
  n == null ? '–' : n.toLocaleString(undefined, { maximumFractionDigits: digits });

const fmtCellKcal = (kcal: number) => {
  const rounded = Math.round(kcal);
  if (rounded >= 10000) return `${Math.round(rounded / 1000)}k`;
  return String(rounded);
};

export const PlanView: React.FC<PlanViewProps> = ({
  today,
  log,
  plan,
  foods,
  meals,
  energy,
  onOpenDay,
  onOpenAdd,
  onAddPlanItem,
  onAddPlanMeal,
  onDeletePlanItem,
  onEatPlanItems,
  query,
}) => {
  const bounds = useMemo(() => planBounds(today), [today]);
  const [weekStart, setWeekStart] = useState<string>(() => bounds.currentWeekStart);
  const [selectedDate, setSelectedDate] = useState<string>(() => today);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [pickerMeal, setPickerMeal] = useState<Meal | null>(null);
  const pickerTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preserves existing state synchronization and its timing
    if (weekStart < bounds.minWeekStart) setWeekStart(bounds.minWeekStart);
    else if (weekStart > bounds.maxWeekStart) setWeekStart(bounds.maxWeekStart);
    if (selectedDate < bounds.minDay) setSelectedDate(bounds.minDay);
    else if (selectedDate > bounds.maxDay) setSelectedDate(bounds.maxDay);
  }, [bounds, weekStart, selectedDate]);

  const daysInWeek = useMemo(() => weekDays(weekStart), [weekStart]);
  const planByDate = useMemo(() => summarizePlanByDate(plan), [plan]);

  const todayLogEntries = useMemo(
    () => log.filter((e) => e.date === today).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)),
    [log, today]
  );
  const dayPlanEntries = useMemo(
    () => plan.filter((e) => e.date === selectedDate).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)),
    [plan, selectedDate]
  );
  const visiblePlan = useMemo(() => applyListQuery(dayPlanEntries, byNameQuery(query)), [dayPlanEntries, query]);
  const visibleLogged = useMemo(() => applyListQuery(todayLogEntries, byNameQuery(query)), [todayLogEntries, query]);
  const searching = query.trim() !== '';

  const isToday = selectedDate === today;
  const target = energy?.target ?? null;
  const isFuture = selectedDate > today;

  const shownTotals = useMemo(() => sumNutrients(dayPlanEntries.map((e) => e.nutrients)), [dayPlanEntries]);

  const shiftWeek = (deltaWeeks: number) => {
    const nextWeek = shiftDay(weekStart, deltaWeeks * 7);
    if (nextWeek < bounds.minWeekStart || nextWeek > bounds.maxWeekStart) return;
    setWeekStart(nextWeek);
    let nextSelected = shiftDay(selectedDate, deltaWeeks * 7);
    if (nextSelected < bounds.minDay) nextSelected = bounds.minDay;
    if (nextSelected > bounds.maxDay) nextSelected = bounds.maxDay;
    setSelectedDate(nextSelected);
  };

  const jumpToToday = () => {
    setWeekStart(bounds.currentWeekStart);
    setSelectedDate(today);
  };

  const openPicker = (meal: Meal, button: HTMLButtonElement) => {
    pickerTriggerRef.current = button;
    setPickerMeal(meal);
  };

  const renderPlannedMealCards = (eatDate: string, eatLabel: string) =>
    MEALS.map((meal) => {
      const list = visiblePlan.filter((e) => e.meal === meal.key);
      if (searching && list.length === 0) return null;
      const kcal = list.reduce((s, e) => s + (e.nutrients.calories ?? 0), 0);
      return (
        <section key={meal.key} className="card meal-card" aria-labelledby={`plan-meal-${meal.key}`}>
          <div className="meal-head">
            <h3 id={`plan-meal-${meal.key}`} className="meal-title">
              {meal.label}
            </h3>
            <span className="meal-kcal">{list.length > 0 ? `${fmt(kcal)} kcal` : ''}</span>
            {list.length > 0 && (
              <button
                type="button"
                className="secondary-btn pill-btn"
                onClick={() => onEatPlanItems(list, eatDate)}
                title={`Copy ${meal.label.toLowerCase()} to ${eatDate === today ? "today's" : formatDay(eatDate, today)} log`}
              >
                <Check size={13} aria-hidden="true" />
                {eatLabel}
              </button>
            )}
            <button
              type="button"
              className="secondary-btn icon-btn"
              aria-label={`Plan food for ${meal.label}`}
              // eslint-disable-next-line react-hooks/refs -- the click handler stores the button only when clicked
              onClick={(e) => openPicker(meal.key, e.currentTarget)}
            >
              <Plus size={16} aria-hidden="true" />
            </button>
          </div>
          {list.length === 0 ? (
            <p className="meal-empty">Nothing planned.</p>
          ) : (
            <ul className="entry-list">
              {list.map((item) => (
                <li key={item.id} className="entry-row">
                  <div className="entry-main">
                    <span className="entry-name">{item.name}</span>
                    <span className="entry-meta">
                      {item.amountText}
                      {item.nutrients.protein != null && ` · P ${fmt(item.nutrients.protein, 1)}`}
                      {item.nutrients.carbs != null && ` · C ${fmt(item.nutrients.carbs, 1)}`}
                      {item.nutrients.fat != null && ` · F ${fmt(item.nutrients.fat, 1)}`}
                    </span>
                  </div>
                  <span className="entry-kcal">{fmt(item.nutrients.calories)}</span>
                  <button
                    type="button"
                    className="ghost-btn icon-btn"
                    aria-label={`${eatLabel}: ${item.name}`}
                    title={eatLabel}
                    onClick={() => onEatPlanItems([item], eatDate)}
                  >
                    <Check size={16} aria-hidden="true" />
                  </button>
                  <TrashDeleteButton
                    className="row-delete"
                    label={`Remove planned ${item.name}`}
                    onClick={() => onDeletePlanItem(item)}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      );
    });

  return (
    <div className="view">
      <div className="week-nav">
        <button
          type="button"
          className="secondary-btn icon-btn"
          aria-label="Previous week"
          disabled={weekStart <= bounds.minWeekStart}
          onClick={() => shiftWeek(-1)}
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
          onClick={() => shiftWeek(1)}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
        {(weekStart !== bounds.currentWeekStart || selectedDate !== today) && (
          <button type="button" className="secondary-btn day-today-btn" onClick={jumpToToday}>
            Today
          </button>
        )}
      </div>

      <section className="card week-card" aria-label="Week calendar">
        <div className="week-grid" role="group" aria-label="Days in week">
          {daysInWeek.map((d) => {
            const inWindow = d >= bounds.minDay && d <= bounds.maxDay;
            const cellIsToday = d === today;
            const cellSelected = d === selectedDate;
            const summary = planByDate.get(d);
            const kcal = summary?.kcal ?? 0;
            const hasItems = (summary?.count ?? 0) > 0;
            const cellOver = target != null && hasItems && kcal > target;
            const fillPct = target && hasItems ? Math.min(100, (kcal / target) * 100) : hasItems ? 100 : 0;
            const stateText = !inWindow ? 'past, see History' : hasItems ? `${Math.round(kcal)} kcal planned` : 'nothing planned';
            const dayLabel = formatDay(d, today);
            const longLabel = formatLongDay(d, today);
            const dateLabel = dayLabel === longLabel ? dayLabel : `${dayLabel}, ${longLabel}`;

            return (
              <button
                key={d}
                type="button"
                disabled={!inWindow}
                aria-pressed={cellSelected}
                aria-label={`${dateLabel}, ${stateText}`}
                className={[
                  'week-cell',
                  cellSelected ? 'is-selected' : '',
                  cellIsToday ? 'is-today' : '',
                  'is-future',
                  !inWindow ? 'is-outside' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => setSelectedDate(d)}
              >
                <span className="week-cell-dow">{shortWeekday(d)}</span>
                <span className="week-cell-num">{dayOfMonth(d)}</span>
                <span className={`week-cell-kcal ${cellOver ? 'is-over' : ''}`}>
                  {inWindow && hasItems ? fmtCellKcal(kcal) : '–'}
                </span>
                <span className="week-cell-bar" aria-hidden="true">
                  {inWindow && hasItems && (
                    <span
                      className={`week-cell-fill is-planned ${cellOver ? 'is-over' : ''}`}
                      style={{ width: `${fillPct}%` }}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="plan-day-head">
        <div className="plan-day-title-wrap">
          <h3 className="plan-day-title">{formatDay(selectedDate, today)}</h3>
          {(isToday || selectedDate === shiftDay(today, -1) || selectedDate === shiftDay(today, 1)) && (
            <span className="muted small">{formatLongDay(selectedDate, today)}</span>
          )}
          <span className="plan-status-badge is-planned">Planned · not eaten</span>
        </div>
      </div>

      <section className="card summary-card" aria-label="Planned">
        <button
          type="button"
          className="summary-toggle"
          aria-expanded={summaryOpen}
          aria-controls="plan-summary-more"
          onClick={() => setSummaryOpen((v) => !v)}
        >
          <span className="summary-text">
            <span className="summary-kicker">Planned</span>
            <span className="summary-line">
              {fmt(shownTotals.calories ?? 0)} kcal · P {fmt(shownTotals.protein, 1)} g · C {fmt(shownTotals.carbs, 1)} g · F{' '}
              {fmt(shownTotals.fat, 1)} g
            </span>
          </span>
          <ChevronDown size={16} aria-hidden="true" className={`summary-chevron ${summaryOpen ? 'is-open' : ''}`} />
        </button>
        {summaryOpen && (
          <dl id="plan-summary-more" className="summary-more">
            <div>
              <dt>Sodium</dt>
              <dd>{fmt(shownTotals.sodium)} mg</dd>
            </div>
            <div>
              <dt>Sugars</dt>
              <dd>{fmt(shownTotals.sugar, 1)} g</dd>
            </div>
            <div>
              <dt>Fiber</dt>
              <dd>{fmt(shownTotals.fiber, 1)} g</dd>
            </div>
            <div>
              <dt>Saturated fat</dt>
              <dd>{fmt(shownTotals.satFat, 1)} g</dd>
            </div>
            <div>
              <dt>Cholesterol</dt>
              <dd>{fmt(shownTotals.cholesterol)} mg</dd>
            </div>
          </dl>
        )}
      </section>

      {isToday && (
        <>
          {!(searching && visiblePlan.length === 0) && (
            <>
              <div className="plan-section-heading">
                <h3 className="plan-subheading">Planned for today</h3>
                <span className="muted small">Tap I ate this to copy into the log</span>
              </div>
              {renderPlannedMealCards(today, 'I ate this')}
            </>
          )}
          {visibleLogged.length > 0 && (
            <section className="card plan-section-full" aria-labelledby="today-logged-summary">
              <div className="card-head">
                <h3 id="today-logged-summary" className="card-title">
                  Logged today
                </h3>
                <button type="button" className="secondary-btn pill-btn" onClick={() => onOpenDay(today)}>
                  Open in History
                </button>
              </div>
              <ul className="entry-list">
                {visibleLogged.map((e) => (
                  <li key={e.id} className="entry-row">
                    <div className="entry-main">
                      <span className="entry-name">{e.name}</span>
                      <span className="entry-meta">
                        {MEALS.find((m) => m.key === e.meal)?.label} · {e.amountText}
                      </span>
                    </div>
                    <span className="entry-kcal">{fmt(e.nutrients.calories)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {searching &&
            (dayPlanEntries.length > 0 || todayLogEntries.length > 0) &&
            visiblePlan.length === 0 &&
            visibleLogged.length === 0 && <EmptyMatches listName="Plan" />}
        </>
      )}

      {isFuture &&
        (searching && dayPlanEntries.length > 0 && visiblePlan.length === 0 ? (
          <EmptyMatches listName="Plan" />
        ) : (
          renderPlannedMealCards(today, 'Ate today')
        ))}

      <PlanFoodModal
        open={pickerMeal !== null}
        date={selectedDate}
        initialMeal={pickerMeal ?? 'breakfast'}
        foods={foods}
        meals={meals}
        onClose={() => setPickerMeal(null)}
        onSave={onAddPlanItem}
        onAddMeal={onAddPlanMeal}
        onGoToAdd={onOpenAdd}
        restoreFocusRef={pickerTriggerRef}
      />
    </div>
  );
};
