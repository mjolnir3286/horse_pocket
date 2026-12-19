import type { CSSProperties } from 'react';
import { criticalOf, tensLabel, type DieRoll } from '../lib/dice';
import { d2FaceLabel } from '../lib/stats';
import { DieShape } from './DieShape';

export type RollPhase = 'idle' | 'rolling' | 'settling' | 'landed';

/**
 * One die in the roll card, with its tumble and shadow. A d100 shows its two d10s (tens and
 * ones) side by side, tumbling and landing together. `shown` is the face to draw: a flicker
 * while rolling, the result once settling. `null` draws "?" before the first roll.
 */
export function RolledDie({
  roll,
  shown,
  phase,
  size,
  index,
  animate,
  headsTails = false,
}: {
  roll: Pick<DieRoll, 'die'>;
  shown: DieRoll | null;
  phase: RollPhase;
  size: number;
  index: number;
  animate: boolean;
  /** Single d2 only (#338): show Heads for 1 and Tails for 2 instead of the number. */
  headsTails?: boolean;
}) {
  const critical = phase === 'landed' && shown ? criticalOf(shown) : null;
  const moving = animate && (phase === 'rolling' || phase === 'settling');
  const style = { '--turn-dir': index % 2 === 0 ? -1 : 1, '--turn-size': `${size}px` } as CSSProperties;
  const className = ['rolled-die', roll.die === 'd2' ? 'is-coin' : '', moving ? 'is-tumbling' : '', critical ? `is-critical-${critical}` : ''].filter(Boolean).join(' ');
  const pop = animate && phase === 'landed' ? 'is-popped' : phase === 'landed' ? 'is-landed' : undefined;

  const faces =
    roll.die === 'd100' ? (
      <span className="d100-pair">
        <DieShape die="d10" size={size * 0.62} text={shown?.d100 ? tensLabel(shown.d100.tens) : '?'} textClassName={pop} />
        <DieShape die="d10" size={size * 0.62} text={shown?.d100 ? String(shown.d100.ones) : '?'} textClassName={pop} />
      </span>
    ) : (
      <DieShape die={roll.die} size={size} text={shown ? (roll.die === 'd2' ? d2FaceLabel(shown.value, headsTails) : String(shown.value)) : '?'} textClassName={pop} />
    );

  return (
    <span className={className} style={style}>
      <span className="rolled-die-body">{faces}</span>
      <span className="rolled-die-shadow" aria-hidden="true" />
    </span>
  );
}
