import { Minus, Plus, Trash2 } from 'lucide-react';
import { DieIcon } from '@hp/shared';
import { DICE, MAX_GROUP_DICE, SIDES, formatGroup, groupSize, type DieKind, type GroupCounts } from '../lib/dice';
import { DieShape } from './DieShape';

export interface TabletopViewProps {
  counts: GroupCounts;
  onCountChange: (die: DieKind, delta: 1 | -1) => void;
  onClear: () => void;
  onOpenDie: (die: DieKind) => void;
  onRollGroup: () => void;
  /** Last results, kept in memory only. */
  lastByDie: Partial<Record<DieKind, number>>;
  lastGroup: number | null;
  shake: { supported: boolean; on: boolean; onChange: (on: boolean) => void };
}

/** The die on a card: the d100 shows two small d10s, like when it rolls. */
function CardFace({ die }: { die: DieKind }) {
  if (die === 'd100') {
    return (
      <span className="d100-pair">
        <DieShape die="d10" size={34} text="00" />
        <DieShape die="d10" size={34} text="0" />
      </span>
    );
  }
  return <DieShape die={die} size={52} text={String(SIDES[die])} />;
}

/** Tabletop (#158): a card per die, + and − to build a group, and the group's summary bar. */
export function TabletopView({ counts, onCountChange, onClear, onOpenDie, onRollGroup, lastByDie, lastGroup, shake }: TabletopViewProps) {
  const size = groupSize(counts);
  const full = size >= MAX_GROUP_DICE;

  return (
    <section className={`view tabletop${size > 0 ? ' has-group' : ''}`} aria-labelledby="tabletop-title">
      <div className="view-head">
        <h2 id="tabletop-title" className="view-title">
          Tabletop
        </h2>
        {shake.supported && (
          <label className="switch-row">
            <span>Shake to roll</span>
            <input type="checkbox" role="switch" className="switch" checked={shake.on} onChange={(e) => shake.onChange(e.target.checked)} />
          </label>
        )}
      </div>

      <ul className="dice-grid">
        {DICE.map((die) => {
          const count = counts[die] ?? 0;
          const last = lastByDie[die];
          return (
            <li key={die} className="die-card">
              <button type="button" className="die-card-open" onClick={() => onOpenDie(die)} aria-label={`Open ${die}`}>
                <CardFace die={die} />
                <span className="die-card-name">{die}</span>
                <span className="die-card-last">{last !== undefined ? `Last: ${last}` : '\u00a0'}</span>
              </button>
              <div className="die-card-count">
                <button
                  type="button"
                  className="secondary-btn icon-btn count-btn"
                  aria-label={`Remove a ${die} from the group`}
                  disabled={count === 0}
                  onClick={() => onCountChange(die, -1)}
                >
                  <Minus size={16} aria-hidden="true" />
                </button>
                <span className={`count-badge${count > 0 ? ' is-on' : ''}`} aria-label={`${count} in the group`}>
                  ×{count}
                </span>
                <button
                  type="button"
                  className="secondary-btn icon-btn count-btn"
                  aria-label={`Add a ${die} to the group`}
                  disabled={full}
                  onClick={() => onCountChange(die, 1)}
                >
                  <Plus size={16} aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {size > 0 && (
        <div className="group-bar" role="region" aria-label="Dice group">
          <div className="group-bar-text">
            <span className="group-bar-dice">{formatGroup(counts)}</span>
            <span className="group-bar-last">
              {lastGroup !== null ? `Last: ${lastGroup}` : full ? `Up to ${MAX_GROUP_DICE} dice` : '\u00a0'}
            </span>
          </div>
          <button type="button" className="secondary-btn group-bar-clear trash-delete-btn" onClick={onClear}>
            <Trash2 size={15} aria-hidden="true" />
            Clear
          </button>
          <button type="button" className="primary-btn group-bar-roll" onClick={() => onRollGroup()}>
            <DieIcon size={18} />
            Roll
          </button>
        </div>
      )}
    </section>
  );
}
