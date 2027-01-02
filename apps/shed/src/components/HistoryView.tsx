import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, CopyPlus } from 'lucide-react';
import type { EnergyResult } from '../lib/energy';
import { sumNutrients } from '../lib/nutrition';
import { MEALS, type LogEntry } from '../lib/storage';
import { foodRow } from '../lib/dayCards';
import { dayOfMonth, formatDay, formatLongDay, formatWeekRange, parseDayKey, shortWeekday, startOfWeek } from '../lib/dates';
import { entriesForDay, indexLogByDate, type HistoryBounds } from '../lib/history';
import {
  dayDots,
  daySummaryText,
  entriesForDays,
  foodGlance,
  glance,
  JOURNAL_PERIODS,
  monthGrid,
  periodDays,
  stepAnchor,
  toggleKind,
  type JournalPeriod,
} from '../lib/journalView';
import { journalRow } from '../lib/dayCards';
import { lastLoggedNote, lastTakenLabel, type JournalEntry, type JournalType, type TitleColor } from '../lib/journal';
import { PlatformFilterMenu } from '@hp/shared';
import { hueCss } from '../lib/colors';
import { WaterRow } from './WaterRow';
import { Segmented } from './Segmented';
import type { WaterDay } from '../lib/water';
import { waterFor } from '../lib/water';

const WEEKDAY_HEADS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fmt = (n: number | null, digits = 0) => (n == null ? '–' : n.toLocaleString(undefined, { maximumFractionDigits: digits }));

interface HistoryViewProps {
  today: string;
  date: string;
  onDateChange: (date: string) => void;
  bounds: HistoryBounds;
  log: LogEntry[];
  energy: EnergyResult | null;
  waterDays: WaterDay[];
  waterGoal: number | null;
  onWaterAdjust: (deltaFlOz: number) => void;
  onWaterSet: (flOz: number) => void;
  onAddToMeal: (meal: LogEntry['meal']) => void;
  onEditFood: (entry: LogEntry, trigger: HTMLElement) => void;
  onCopyToToday: (entry: LogEntry) => void;
  journalTypes: readonly JournalType[];
  titleColors: readonly TitleColor[];
  journalFilter: readonly string[];
  onJournalFilter: (filter: string[]) => void;
  journalEntries: readonly JournalEntry[];
  journalIndex: Map<string, JournalEntry[]>;
  onOpenJournal: (entry: JournalEntry, trigger: HTMLElement) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = (props) => {
  const [mode, setMode] = useState<'food' | 'journal'>('food');
  const [period, setPeriod] = useState<JournalPeriod>('month');
  const [anchor, setAnchor] = useState(props.date);
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [openMeal, setOpenMeal] = useState<string | null>(null);
  const [glanceOpen, setGlanceOpen] = useState(false);
  const logIndex = useMemo(() => indexLogByDate(props.log), [props.log]);
  const days = useMemo(() => periodDays(period, anchor), [period, anchor]);
  const target = props.energy?.target ?? null;

  const setViewDay = (day: string) => {
    setAnchor(day);
    props.onDateChange(day);
  };
  const periodLabel =
    period === 'day' ? formatDay(anchor, props.today) : period === 'week' ? formatWeekRange(startOfWeek(anchor), props.today) : parseDayKey(anchor).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  const foodPeriodEntries = days.flatMap((d) => entriesForDay(logIndex, d));
  const journalShown = entriesForDays(props.journalIndex, days, props.journalFilter);

  return (
    <div className="view history-view">
      <div className="history-title-row">
        <h2 className="view-title">History</h2>
        <Segmented<'food' | 'journal'>
          label="History"
          hideLabel
          value={mode}
          onChange={setMode}
          options={[
            { value: 'food', label: 'Food' },
            { value: 'journal', label: 'Journal' },
          ]}
        />
      </div>
      <div className="jr-nav">
        <button type="button" className="secondary-btn icon-btn" aria-label={`Previous ${period}`} onClick={() => setViewDay(stepAnchor(period, anchor, -1))}>
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <h3 className="jr-nav-title" aria-live="polite">
          {periodLabel}
        </h3>
        <button type="button" className="secondary-btn icon-btn" aria-label={`Next ${period}`} onClick={() => setViewDay(stepAnchor(period, anchor, 1))}>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
        <button type="button" className="jr-nav-today" disabled={days.includes(props.today)} onClick={() => setViewDay(props.today)}>
          Today
        </button>
      </div>
      <Segmented<JournalPeriod>
        label="View"
        hideLabel
        value={period}
        onChange={setPeriod}
        options={JOURNAL_PERIODS.map((p) => ({ value: p.key, label: p.label }))}
      />

      {mode === 'food' && period === 'month' && (
        <section className="card jr-month" aria-label={periodLabel}>
          <div className="jr-grid jr-grid-head" aria-hidden="true">
            {WEEKDAY_HEADS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          {monthGrid(anchor).map((row, i) => (
            <div key={i} className="jr-grid">
              {row.map((day, j) => {
                if (!day) return <span key={j} className="jr-cell is-blank" aria-hidden="true" />;
                const list = entriesForDay(logIndex, day);
                const kcal = list.reduce((s, e) => s + (e.nutrients.calories ?? 0), 0);
                const fill = target ? Math.min(100, (kcal / target) * 100) : list.length ? 100 : 0;
                return (
                  <button
                    key={day}
                    type="button"
                    className={`jr-cell ${day === props.today ? 'is-today' : ''}`}
                    aria-label={`${formatLongDay(day, props.today)}: ${list.length ? `${Math.round(kcal)} kcal` : 'no food'}`}
                    onClick={() => {
                      setAnchor(day);
                      setPeriod('day');
                      props.onDateChange(day);
                    }}
                  >
                    <span className="jr-cell-num">{dayOfMonth(day)}</span>
                    {list.length > 0 && (
                      <span className="food-day-bar" aria-hidden="true">
                        <span className="food-day-fill" style={{ width: `${fill}%` }} />
                      </span>
                    )}
                    <span className="meal-dot-slots" aria-hidden="true">
                      {MEALS.map((meal) => (
                        <span
                          key={meal.key}
                          className={`meal-dot meal-dot-${meal.key}${list.some((e) => e.meal === meal.key) ? '' : ' is-empty'}`}
                        />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </section>
      )}

      {mode === 'food' && period === 'week' && (
        <section className="card" aria-label="This week">
          <ul className="jr-week">
            {days.map((day) => {
              const list = entriesForDay(logIndex, day);
              const kcal = list.reduce((s, e) => s + (e.nutrients.calories ?? 0), 0);
              const fill = target ? Math.min(100, (kcal / (target || 1)) * 100) : list.length ? 100 : 0;
              const open = openDay === day;
              return (
                <li key={day}>
                  <button type="button" className={`jr-week-row ${day === props.today ? 'is-today' : ''}`} aria-expanded={open} onClick={() => setOpenDay(open ? null : day)}>
                    <span className="jr-week-day">
                      {shortWeekday(day)} {dayOfMonth(day)}
                    </span>
                    {list.length > 0 && (
                      <span className="food-day-bar" aria-hidden="true">
                        <span className="food-day-fill" style={{ width: `${fill}%` }} />
                      </span>
                    )}
                    <span className="muted small jr-week-kcal">{list.length ? `${fmt(kcal)} kcal` : '0 kcal'}</span>
                    <ChevronDown size={16} aria-hidden="true" className={`summary-chevron ${open ? 'is-open' : ''}`} />
                  </button>
                  {open && list.length === 0 && <p className="meal-empty">No meals logged</p>}
                  {open && list.length > 0 &&
                    MEALS.map((meal) => {
                      const mealList = list.filter((e) => e.meal === meal.key);
                      const mealOpen = openMeal === `${day}:${meal.key}`;
                      const mealKcal = mealList.reduce((s, e) => s + (e.nutrients.calories ?? 0), 0);
                      return (
                        <div key={meal.key} className="history-meal-block">
                          <button
                            type="button"
                            className="jr-week-row history-meal-toggle"
                            aria-expanded={mealOpen}
                            onClick={() => setOpenMeal(mealOpen ? null : `${day}:${meal.key}`)}
                          >
                            <span>{meal.label}</span>
                            <span className="muted small jr-week-kcal">{mealList.length ? `${fmt(mealKcal)} kcal` : ''}</span>
                            <ChevronDown size={16} aria-hidden="true" className={`summary-chevron ${mealOpen ? 'is-open' : ''}`} />
                          </button>
                          {mealOpen &&
                            (mealList.length === 0 ? (
                              <p className="meal-empty">Nothing logged.</p>
                            ) : (
                              <ul className="entry-list">
                                {mealList.map((e) => (
                                  <li key={e.id} className="entry-row">
                                    <button type="button" className="entry-main entry-edit day-row" onClick={(ev) => props.onEditFood(e, ev.currentTarget)}>
                                      <span className="entry-name">{e.name}</span>
                                      <span className="entry-kcal">{foodRow(e).calories}</span>
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            ))}
                        </div>
                      );
                    })}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {mode === 'food' && period === 'day' && (
        <FoodDay
          today={props.today}
          date={anchor}
          entries={entriesForDay(logIndex, anchor)}
          energy={props.energy}
          waterFlOz={waterFor(props.waterDays, anchor)}
          waterGoal={props.waterGoal}
          onWaterAdjust={props.onWaterAdjust}
          onWaterSet={props.onWaterSet}
          onEdit={props.onEditFood}
          onCopyToToday={props.onCopyToToday}
          onAddToMeal={props.onAddToMeal}
          onDateChange={(d) => {
            setAnchor(d);
            props.onDateChange(d);
          }}
        />
      )}

      {mode === 'journal' && (
        <>
          <PlatformFilterMenu
            noun="Types"
            options={props.journalTypes.map((k) => ({
              id: k.id,
              name: k.name,
              color: hueCss(k.hue),
              count: props.journalEntries.filter((e) => e.typeId === k.id).length,
            }))}
            selectedIds={[...props.journalFilter]}
            isAll={props.journalFilter.length === props.journalTypes.length}
            isNone={false}
            showSelectAll={false}
            clearAlways
            onToggle={(id) => props.onJournalFilter(toggleKind(props.journalFilter, id))}
            onSelectAll={() => props.onJournalFilter(props.journalTypes.map((t) => t.id))}
            onClear={() => props.onJournalFilter(props.journalTypes.map((t) => t.id))}
          />
          {period === 'month' && (
            <section className="card jr-month" aria-label={periodLabel}>
              <div className="jr-grid jr-grid-head" aria-hidden="true">
                {WEEKDAY_HEADS.map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
              {monthGrid(anchor).map((row, i) => (
                <div key={i} className="jr-grid">
                  {row.map((day, j) => {
                    if (!day) return <span key={j} className="jr-cell is-blank" aria-hidden="true" />;
                    const list = entriesForDays(props.journalIndex, [day], props.journalFilter);
                    const dots = dayDots(list, props.journalTypes, props.titleColors, props.journalFilter);
                    return (
                      <button
                        key={day}
                        type="button"
                        className={`jr-cell ${day === props.today ? 'is-today' : ''}`}
                        aria-label={`${formatLongDay(day, props.today)}: ${daySummaryText(list, props.journalTypes) || 'no entries'}`}
                        onClick={() => {
                          setAnchor(day);
                          setPeriod('day');
                        }}
                      >
                        <span className="jr-cell-num">{dayOfMonth(day)}</span>
                        <span className="jr-dots" aria-hidden="true">
                          {dots.map((d) => (
                            <span key={d.key} className="jr-dot jr-hue" style={{ ['--jr-h' as string]: String(d.hue) }} />
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </section>
          )}
          {period === 'week' && (
            <section className="card" aria-label="This week">
              <ul className="jr-week">
                {days.map((day) => {
                  const list = entriesForDays(props.journalIndex, [day], props.journalFilter);
                  return (
                    <li key={day}>
                      <div className={`jr-week-row ${day === props.today ? 'is-today' : ''}`}>
                        <span className="jr-week-day">
                          {shortWeekday(day)} {dayOfMonth(day)}
                        </span>
                      </div>
                      {list.map((e) => {
                        const type = props.journalTypes.find((t) => t.id === e.typeId);
                        const r = journalRow(e, type);
                        const hue = type?.trackByTitle
                          ? props.titleColors.find((c) => c.typeId === e.typeId && c.key === e.title.trim().toLowerCase())?.hue ?? type.hue
                          : type?.hue ?? 200;
                        return (
                          <button key={e.id} type="button" className="entry-main entry-edit day-row journal-row" onClick={(ev) => props.onOpenJournal(e, ev.currentTarget)}>
                            <span className="journal-row-line">
                              <span className="jr-dot jr-hue" style={{ ['--jr-h' as string]: String(hue) }} aria-hidden="true" />
                              <span className="entry-name">
                                {r.title} · {type?.name}
                              </span>
                              <span className="journal-time">{r.time}</span>
                            </span>
                          </button>
                        );
                      })}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {period === 'day' && (
            <section className="card" aria-label={`Entries for ${formatLongDay(anchor, props.today)}`}>
              {journalShown.length === 0 ? (
                <p className="meal-empty">No entries.</p>
              ) : (
                <ul className="entry-list">
                  {journalShown.map((e) => {
                    const type = props.journalTypes.find((t) => t.id === e.typeId);
                    const r = journalRow(e, type);
                    return (
                      <li key={e.id} className="entry-row">
                        <button type="button" className="entry-main entry-edit day-row journal-row" onClick={(ev) => props.onOpenJournal(e, ev.currentTarget)}>
                          <span className="journal-row-line">
                            <span
                              className="jr-dot jr-hue"
                              style={{
                                ['--jr-h' as string]: String(
                                  type?.trackByTitle
                                    ? props.titleColors.find((c) => c.typeId === e.typeId && c.key === e.title.trim().toLowerCase())?.hue ?? type.hue
                                    : type?.hue ?? 200
                                ),
                              }}
                              aria-hidden="true"
                            />
                            <span className="entry-name">
                              {r.mood && <span aria-hidden="true">{r.mood} </span>}
                              {r.title}
                            </span>
                            <span className="journal-time">{r.time}</span>
                          </span>
                          {lastLoggedNote(e, props.journalEntries, type) && <span className="muted small">{lastLoggedNote(e, props.journalEntries, type)}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}
        </>
      )}

      <section className="card meal-card" aria-labelledby="glance-title">
        <div className="meal-head">
          <h3 className="meal-heading">
            <button type="button" className="summary-toggle meal-toggle" aria-expanded={glanceOpen} onClick={() => setGlanceOpen((o) => !o)}>
              <span id="glance-title" className="meal-title">
                At a glance
              </span>
              <ChevronDown size={16} aria-hidden="true" className={`summary-chevron ${glanceOpen ? 'is-open' : ''}`} />
            </button>
          </h3>
        </div>
        {glanceOpen && (
          <div id="glance-body">
            {mode === 'food' ? (
              foodGlance(foodPeriodEntries, props.log).length === 0 ? (
                <p className="meal-empty">Nothing in this {period}.</p>
              ) : (
                <ul className="jr-glance">
                  {foodGlance(foodPeriodEntries, props.log).map((row) => (
                    <li key={row.name}>
                      <span className="jr-glance-name">{row.name}</span>
                      <span className="muted small">
                        {row.count} {row.count === 1 ? 'time' : 'times'} · last eaten {formatDay(row.lastDate, props.today)}
                      </span>
                    </li>
                  ))}
                </ul>
              )
            ) : !props.journalTypes.some((t) => t.trackByTitle && props.journalFilter.includes(t.id)) ? (
              <p className="meal-empty">No tracked types selected</p>
            ) : glance(journalShown, props.journalEntries, props.journalTypes, props.titleColors).length === 0 ? (
              <p className="meal-empty">Nothing in this {period}.</p>
            ) : (
              props.journalTypes
                .filter((t) => t.trackByTitle && props.journalFilter.includes(t.id))
                .map((type) => {
                  const rows = glance(journalShown, props.journalEntries, props.journalTypes, props.titleColors).filter((m) => m.key.startsWith(`${type.id}:`));
                  if (rows.length === 0) return null;
                  return (
                    <div key={type.id} className="jr-glance-group">
                      <h4 className="jr-glance-heading">{type.name}</h4>
                      <ul className="jr-glance">
                        {rows.map((m) => (
                          <li key={m.key}>
                            <span className="jr-dot jr-hue" style={{ ['--jr-h' as string]: String(m.hue ?? 200) }} aria-hidden="true" />
                            <span className="jr-glance-name">{m.name}</span>
                            <span className="muted small">
                              {m.count} {m.count === 1 ? 'time' : 'times'} · last logged {lastTakenLabel(m.lastAt)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })
            )}
          </div>
        )}
      </section>
    </div>
  );
};

function FoodDay({
  today,
  date,
  entries,
  energy,
  waterFlOz,
  waterGoal,
  onWaterAdjust,
  onWaterSet,
  onEdit,
  onCopyToToday,
  onAddToMeal,
}: {
  today: string;
  date: string;
  entries: LogEntry[];
  energy: EnergyResult | null;
  waterFlOz: number;
  waterGoal: number | null;
  onWaterAdjust: (delta: number) => void;
  onWaterSet: (n: number) => void;
  onEdit: (entry: LogEntry, trigger: HTMLElement) => void;
  onCopyToToday: (entry: LogEntry) => void;
  onAddToMeal: (meal: LogEntry['meal']) => void;
  onDateChange: (d: string) => void;
}) {
  const totals = sumNutrients(entries.map((e) => e.nutrients));
  const eaten = totals.calories ?? 0;
  const target = energy?.target ?? null;
  const isToday = date === today;
  return (
    <>
      <section className="card summary-card" aria-label="Calories">
        <p className="summary-big">
          {fmt(eaten)} <span className="summary-unit">kcal</span>
          {target != null && <span className="summary-target"> of {fmt(target)} target</span>}
        </p>
        <p className="summary-extra">
          Protein {fmt(totals.protein, 1)} g · Carbs {fmt(totals.carbs, 1)} g · Fat {fmt(totals.fat, 1)} g
        </p>
        <p className="summary-extra">
          Fiber {fmt(totals.fiber, 1)} g · Sugars {fmt(totals.sugar, 1)} g · Sodium {fmt(totals.sodium)} mg
        </p>
      </section>
      <WaterRow
        flOz={waterFlOz}
        goalFlOz={waterGoal}
        onAdjust={onWaterAdjust}
        onSetTotal={onWaterSet}
      />
      {MEALS.map((meal) => {
        const list = entries.filter((e) => e.meal === meal.key);
        return (
          <section key={meal.key} className="card meal-card" aria-label={meal.label}>
            <div className="meal-head">
              <h3 className="meal-title">{meal.label}</h3>
              <button type="button" className="secondary-btn" onClick={() => onAddToMeal(meal.key)}>
                Add
              </button>
            </div>
            {list.length === 0 ? (
              <p className="meal-empty">Nothing logged.</p>
            ) : (
              <ul className="entry-list">
                {list.map((e) => (
                  <li key={e.id} className="entry-row">
                    <button type="button" className="entry-main entry-edit day-row" onClick={(ev) => onEdit(e, ev.currentTarget)}>
                      <span className="entry-name">{foodRow(e).name}</span>
                      <span className="entry-kcal">{foodRow(e).calories}</span>
                    </button>
                    {!isToday && (
                      <button type="button" className="ghost-btn icon-btn" aria-label={`Add ${e.name} to today`} onClick={() => onCopyToToday(e)}>
                        <CopyPlus size={16} aria-hidden="true" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </>
  );
}
