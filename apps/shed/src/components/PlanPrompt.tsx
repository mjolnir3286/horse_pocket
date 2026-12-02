import React from 'react';
import { Check } from 'lucide-react';
import { formatDay, formatLongDay } from '../lib/dates';
import { MEALS, type PlanEntry } from '../lib/storage';

interface PlanPromptProps {
  today: string;
  /** The most recent past day that had planned meals. */
  day: string;
  items: PlanEntry[];
  onLog: (items: PlanEntry[]) => void;
  onDismiss: () => void;
}

/** Asks about the last planned day once it has passed. Closing it removes whatever was not logged. */
export const PlanPrompt: React.FC<PlanPromptProps> = ({ today, day, items, onLog, onDismiss }) => {
  const dayLabel = formatDay(day, today);
  const longLabel = formatLongDay(day, today);

  return (
    <section className="card plan-prompt" aria-labelledby="plan-prompt-title">
      <div className="card-head">
        <h2 id="plan-prompt-title" className="card-title">
          Did you eat these?
        </h2>
        <span className="muted small">{dayLabel === longLabel ? dayLabel : `${dayLabel}, ${longLabel}`}</span>
      </div>
      <ul className="entry-list">
        {items.map((item) => (
          <li key={item.id} className="entry-row">
            <div className="entry-main">
              <span className="entry-name">{item.name}</span>
              <span className="entry-meta">
                {MEALS.find((m) => m.key === item.meal)?.label} · {item.amountText}
              </span>
            </div>
            <span className="entry-kcal">{item.nutrients.calories != null ? Math.round(item.nutrients.calories) : '–'}</span>
            <button
              type="button"
              className="ghost-btn icon-btn"
              aria-label={`Log ${item.name} to ${dayLabel}`}
              title="Log"
              onClick={() => onLog([item])}
            >
              <Check size={16} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <div className="plan-prompt-actions">
        <button type="button" className="primary-btn" onClick={() => onLog(items)}>
          Log all
        </button>
        <button type="button" className="secondary-btn" onClick={onDismiss}>
          Dismiss
        </button>
      </div>
      <p className="muted small plan-prompt-note">Dismiss removes whatever is left from your plan.</p>
    </section>
  );
};
