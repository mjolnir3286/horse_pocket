import type { CSSProperties, ReactNode } from 'react';
import { criticalOf, tensLabel, type DieRoll } from '../lib/dice';
import { d2FaceLabel } from '../lib/stats';
import { DieShape } from './DieShape';

export type RollPhase = 'idle' | 'rolling' | 'settling' | 'landed';

/**
 * One die in the roll card, with its tumble and shadow. A d100 shows its two d10s (tens and
 * ones) side by side, each tumbling on its own center with its own shadow, and landing together.
 * `shown` is the face to draw: a flicker while rolling, the result once settling. `null` draws
 * "?" before the first roll.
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
  const dir = index % 2 === 0 ? -1 : 1;
  const pop = animate && phase === 'landed' ? 'is-popped' : phase === 'landed' ? 'is-landed' : undefined;

  if (roll.die === 'd100') {
    const part = size * 0.62;
    const tens = (
      <SingleDie
        className={[moving ? 'is-tumbling' : '', critical ? `is-critical-${critical}` : ''].filter(Boolean).join(' ')}
        dir={dir}
        size={part}
      >
        <DieShape die="d10" size={part} text={shown?.d100 ? tensLabel(shown.d100.tens) : '?'} textClassName={pop} />
      </SingleDie>
    );
    const ones = (
      <SingleDie
        className={[moving ? 'is-tumbling' : '', critical ? `is-critical-${critical}` : ''].filter(Boolean).join(' ')}
        dir={-dir}
        size={part}
      >
        <DieShape die="d10" size={part} text={shown?.d100 ? String(shown.d100.ones) : '?'} textClassName={pop} />
      </SingleDie>
    );
    return (
      <span className="d100-pair is-rolled">
        {tens}
        {ones}
      </span>
    );
  }

  const className = [roll.die === 'd2' ? 'is-coin' : '', moving ? 'is-tumbling' : '', critical ? `is-critical-${critical}` : ''].filter(Boolean).join(' ');
  return (
    <SingleDie className={className} dir={dir} size={size}>
      <DieShape die={roll.die} size={size} text={shown ? (roll.die === 'd2' ? d2FaceLabel(shown.value, headsTails) : String(shown.value)) : '?'} textClassName={pop} />
    </SingleDie>
  );
}

/** One tumbling die: the shape in a `.rolled-die-body` that rotates around its own center, over its own shadow. */
function SingleDie({ className, dir, size, children }: { className: string; dir: number; size: number; children: ReactNode }) {
  const style = { '--turn-dir': dir, '--turn-size': `${size}px` } as CSSProperties;
  return (
    <span className={`rolled-die ${className}`.trim()} style={style}>
      <span className="rolled-die-body">{children}</span>
      <span className="rolled-die-shadow" aria-hidden="true" />
    </span>
  );
}
