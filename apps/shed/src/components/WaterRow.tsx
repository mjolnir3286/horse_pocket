import React, { useState } from 'react';
import { formatWater, parseWaterTotal, WATER_STEP_FL_OZ } from '../lib/water';

interface WaterRowProps {
  flOz: number;
  goalFlOz: number | null;
  onAdjust: (deltaFlOz: number) => void;
  onSetTotal: (flOz: number) => void;
}

/** Compact water row: amount, optional bar, −4 / +4, and a typed total. */
export const WaterRow: React.FC<WaterRowProps> = ({ flOz, goalFlOz, onAdjust, onSetTotal }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const typed = String(Math.round(flOz));
  const amount = typed;
  const progress = goalFlOz ? Math.min(1, flOz / goalFlOz) : 0;

  const commit = () => {
    const next = parseWaterTotal(draft);
    if (next != null) onSetTotal(next);
    setEditing(false);
  };

  return (
    <section className="card water-card water-row-compact" aria-label="Water">
      <div className="water-row">
        <div className="summary-text water-toggle">
          <span className="summary-kicker">Water</span>
          {editing ? (
            <input
              className="input water-total-input"
              inputMode="numeric"
              aria-label="Water total in fl oz"
              value={draft}
              autoFocus
              onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commit();
                }
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setEditing(false);
                }
              }}
            />
          ) : (
            <button
              type="button"
              className="water-amount-btn"
              aria-label={`Water ${amount} fl oz. Tap to type a total.`}
              onClick={() => {
                setDraft(typed);
                setEditing(true);
              }}
            >
              <span className="water-amount-box">{amount}</span>
              {goalFlOz != null ? <span className="water-goal-text"> / {formatWater(goalFlOz)}</span> : <span className="water-goal-text"> fl oz</span>}
            </button>
          )}
          {goalFlOz != null && (
            <div
              className="progress small water-thin-bar"
              role="progressbar"
              aria-label="Water against target"
              aria-valuemin={0}
              aria-valuemax={goalFlOz}
              aria-valuenow={Math.min(flOz, goalFlOz)}
            >
              <div className="progress-fill" style={{ width: `${progress * 100}%` }} />
            </div>
          )}
        </div>
        <button type="button" className="water-step water-step-tonal" aria-label="Remove 4 fl oz of water" disabled={flOz <= 0} onClick={() => onAdjust(-WATER_STEP_FL_OZ)}>
          −4
        </button>
        <button type="button" className="water-step water-step-tonal" aria-label="Add 4 fl oz of water" onClick={() => onAdjust(WATER_STEP_FL_OZ)}>
          +4
        </button>
      </div>
    </section>
  );
};
