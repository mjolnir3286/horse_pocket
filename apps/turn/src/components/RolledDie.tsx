import type { CSSProperties } from 'react';
import { criticalOf, tensLabel, type DieRoll } from '../lib/dice';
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
}: {
  roll: Pick<DieRoll, 'die'>;
  shown: DieRoll | null;
  phase: RollPhase;
  size: number;
  index: number;
  animate: boolean;
}) {
  const critical = phase === 'landed' && shown ? criticalOf(shown) : null;
  const moving = animate && (phase === 'rolling' || phase === 'settling');
  const style = { '--turn-dir': index % 2 === 0 ? -1 : 1, '--turn-size': `${size}px` } as CSSProperties;
  const className = ['rolled-die', moving ? 'is-tumbling' : '', critical ? `is-critical-${critical}` : ''].filter(Boolean).join(' ');
  const pop = animate && phase === 'landed' ? 'is-popped' : phase === 'landed' ? 'is-landed' : undefined;

  const faces =
    roll.die === 'd100' ? (
      <span className="d100-pair">
        <DieShape die="d10" size={size * 0.62} text={shown?.d100 ? tensLabel(shown.d100.tens) : '?'} textClassName={pop} />
        <DieShape die="d10" size={size * 0.62} text={shown?.d100 ? String(shown.d100.ones) : '?'} textClassName={pop} />
      </span>
    ) : (
      <DieShape die={roll.die} size={size} text={shown ? String(shown.value) : '?'} textClassName={pop} />
    );

  return (
    <span className={className} style={style}>
      <span className="rolled-die-body">{faces}</span>
      <span className="rolled-die-shadow" aria-hidden="true" />
    </span>
  );
}
