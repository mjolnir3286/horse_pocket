import React, { useMemo, useState } from 'react';
import { ChevronDown, Target } from 'lucide-react';
import type { EnergyResult } from '../lib/energy';
import { sumNutrients, type Nutrients } from '../lib/nutrition';
import { MEALS, type LogEntry } from '../lib/storage';
import { foodRow, isCardOpen, type DayCardKey, type OpenCards } from '../lib/dayCards';
import { WaterRow } from './WaterRow';

interface TodayViewProps {
  today: string;
  entries: LogEntry[];
  energy: EnergyResult | null;
  waterFlOz: number;
  waterGoal: number | null;
  onWaterAdjust: (deltaFlOz: number) => void;
  onWaterSet: (flOz: number) => void;
  onEdit: (entry: LogEntry, trigger: HTMLElement) => void;
  onOpenProfile: () => void;
  macroTargets?: { protein: number; carbs: number; fat: number } | null;
}

const fmt = (n: number | null, digits = 0) =>
  n == null ? '–' : n.toLocaleString(undefined, { maximumFractionDigits: digits });

function MacroBar({ totals, targets }: { totals: Nutrients; targets?: { protein: number; carbs: number; fat: number } | null }) {
  const p = totals.protein ?? 0;
  const c = totals.carbs ?? 0;
  const f = totals.fat ?? 0;
  const kcal = p * 4 + c * 4 + f * 9;
  const pct = (v: number) => (kcal > 0 ? (v / kcal) * 100 : 0);
  const shown = (v: number) => (kcal > 0 ? Math.round((v / kcal) * 100) : 0);
  const items = [
    { key: 'protein', label: 'Protein', grams: p, share: pct(p * 4), labelShare: shown(p * 4), color: 'var(--jr-med-0)' },
    { key: 'carbs', label: 'Carbs', grams: c, share: pct(c * 4), labelShare: shown(c * 4), color: 'var(--jr-med-1)' },
    { key: 'fat', label: 'Fat', grams: f, share: pct(f * 9), labelShare: shown(f * 9), color: 'var(--jr-med-2)' },
  ];
  return (
    <div className="macro-block">
      <div className={`macro-stack ${kcal > 0 ? '' : 'is-empty'}`} role="img" aria-label="Protein, carbs and fat as a share of calories">
        {kcal > 0 &&
          items.map((m) => (
            <span key={m.key} className="macro-seg" style={{ width: `${m.share}%`, background: m.color }} />
          ))}
        {targets && (
          <>
            <span className="macro-tick" style={{ left: `${targets.protein}%` }} />
            <span className="macro-tick" style={{ left: `${targets.protein + targets.carbs}%` }} />
          </>
        )}
      </div>
      <div className="macro-legend">
        {items.map((m) => (
          <div key={m.key} className={`macro-legend-col macro-legend-${m.key}`}>
            <span>
              <span className="jr-dot" style={{ background: m.color }} aria-hidden="true" /> {m.label} {m.labelShare}%
            </span>
            <span>{fmt(m.grams, 1)} g</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Today: current-day food logging. */
export const TodayView: React.FC<TodayViewProps> = ({
  entries,
  energy,
  waterFlOz,
  waterGoal,
  onWaterAdjust,
  onWaterSet,
  onEdit,
  onOpenProfile,
  macroTargets = null,
}) => {
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [openCards, setOpenCards] = useState<OpenCards>({});
  const toggleCard = (key: DayCardKey) => setOpenCards((o) => ({ ...o, [key]: !isCardOpen(o, key, false) }));
  const totals = useMemo(() => sumNutrients(entries.map((e) => e.nutrients)), [entries]);
  const eaten = totals.calories ?? 0;
  const target = energy?.target ?? null;
  const remaining = target != null ? target - eaten : null;
  const progress = target ? Math.min(1, eaten / target) : 0;
  const over = remaining != null && remaining < 0;

  return (
    <div className="view today-view">
      <section className="card summary-card summary-compact" aria-label="Calories">
        <button
          type="button"
          className="summary-toggle summary-compact-toggle"
          aria-expanded={summaryOpen}
          onClick={() => setSummaryOpen((o) => !o)}
        >
          <span className="summary-compact-line">
            {target != null ? (
              <>
                <span>
                  {fmt(eaten)} / {fmt(target)} kcal
                </span>
                <span className={over ? 'is-over' : ''}>
                  {fmt(Math.abs(remaining!))} {over ? 'over' : 'left'}
                </span>
              </>
            ) : (
              <span>{fmt(eaten)} kcal</span>
            )}
          </span>
          <ChevronDown size={16} aria-hidden="true" className={`summary-chevron ${summaryOpen ? 'is-open' : ''}`} />
          {target != null && (
            <span
              className={`progress summary-thin ${over ? 'is-over' : ''}`}
              role="progressbar"
              aria-label="Calories eaten against target"
              aria-valuemin={0}
              aria-valuemax={target}
              aria-valuenow={Math.round(eaten)}
            >
              <div className="progress-fill" style={{ width: `${progress * 100}%` }} />
            </span>
          )}
          <MacroBar totals={totals} targets={macroTargets} />
        </button>
        {summaryOpen && (
          <div className="summary-expanded">
            {target == null && (
              <button type="button" className="secondary-btn" onClick={onOpenProfile}>
                <Target size={15} aria-hidden="true" />
                Set a target
              </button>
            )}
            <dl className="summary-nutrient-grid">
              <div><dt>Saturated fat</dt><dd>{fmt(totals.satFat, 1)} g</dd></div>
              <div><dt>Cholesterol</dt><dd>{fmt(totals.cholesterol)} mg</dd></div>
              <div><dt>Sodium</dt><dd>{fmt(totals.sodium)} mg</dd></div>
              <div><dt>Fiber</dt><dd>{fmt(totals.fiber, 1)} g</dd></div>
              <div><dt>Total sugars</dt><dd>{fmt(totals.sugar, 1)} g</dd></div>
            </dl>
          </div>
        )}
      </section>

      <WaterRow flOz={waterFlOz} goalFlOz={waterGoal} onAdjust={onWaterAdjust} onSetTotal={onWaterSet} />

      {MEALS.map((meal) => {
        const list = entries.filter((e) => e.meal === meal.key);
        const kcal = list.reduce((s, e) => s + (e.nutrients.calories ?? 0), 0);
        const open = isCardOpen(openCards, meal.key, false);
        const listId = `meal-list-${meal.key}`;
        return (
          <section key={meal.key} className="card meal-card meal-card-compact" aria-labelledby={`meal-${meal.key}`}>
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
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
};
