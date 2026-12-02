import React from 'react';
import { ChevronDown, Minus, Plus } from 'lucide-react';
import { formatWater, stepFlOz, type WaterSettings } from '../lib/water';

interface WaterCardProps {
  settings: WaterSettings;
  /** Water for the shown day, in fl oz. */
  flOz: number;
  onAdjust: (deltaFlOz: number) => void;
  onToggleCollapsed: () => void;
}

export const WaterCard: React.FC<WaterCardProps> = ({ settings, flOz, onAdjust, onToggleCollapsed }) => {
  const { unit, goalFlOz, collapsed } = settings;
  const step = stepFlOz(unit);
  const hasMore = goalFlOz != null;
  const open = hasMore && !collapsed;
  const reached = goalFlOz != null && flOz >= goalFlOz;
  const summary = goalFlOz != null ? `${formatWater(flOz, unit)} of ${formatWater(goalFlOz, unit)}` : formatWater(flOz, unit);

  return (
    <section className="card water-card" aria-label="Water">
      <div className="water-row">
        {hasMore ? (
          <button
            type="button"
            className="summary-toggle water-toggle"
            aria-expanded={open}
            aria-controls="water-more"
            onClick={onToggleCollapsed}
          >
            <span className="summary-text">
              <span className="summary-kicker">Water</span>
              <span className="summary-line">{summary}</span>
            </span>
            <ChevronDown size={16} aria-hidden="true" className={`summary-chevron ${open ? 'is-open' : ''}`} />
          </button>
        ) : (
          <div className="summary-text water-toggle">
            <span className="summary-kicker">Water</span>
            <span className="summary-line">{summary}</span>
          </div>
        )}
        <button
          type="button"
          className="secondary-btn icon-btn"
          aria-label={`Remove ${formatWater(step, unit)} of water`}
          disabled={flOz <= 0}
          onClick={() => onAdjust(-step)}
        >
          <Minus size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="secondary-btn icon-btn"
          aria-label={`Add ${formatWater(step, unit)} of water`}
          onClick={() => onAdjust(step)}
        >
          <Plus size={16} aria-hidden="true" />
        </button>
      </div>
      {open && goalFlOz != null && (
        <div id="water-more">
          <div
            className="progress small"
            role="progressbar"
            aria-label="Water against goal"
            aria-valuemin={0}
            aria-valuemax={goalFlOz}
            aria-valuenow={Math.min(flOz, goalFlOz)}
          >
            <div className="progress-fill" style={{ width: `${Math.min(1, flOz / goalFlOz) * 100}%` }} />
          </div>
          <p className="water-note">{reached ? 'Goal reached.' : `${formatWater(goalFlOz - flOz, unit)} to go.`}</p>
        </div>
      )}
    </section>
  );
};
