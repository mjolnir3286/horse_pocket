import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { randomIndex, useFocusTrap } from '@hp/shared';
import { FLICKER_END_MS, ROLL_MS, flickerTimes } from '../lib/animation';
import { criticalOf, expandGroup, formatGroup, formatGroupResult, rollDie, rollGroup, type DieKind, type DieRoll, type GroupCounts } from '../lib/dice';
import { buzz } from '../lib/buzz';
import {
  EMPTY_D2_STATS,
  countD2,
  d2FaceLabel,
  d2Percents,
  d2StatsLabels,
  d2Tone,
  formatPercent,
  type D20Crits,
} from '../lib/stats';
import { requestRoll, type RollSource } from '../lib/rollSource';

export type { RollSource };
import { RolledDie, type RollPhase } from './RolledDie';

export type RollTarget = { kind: 'single'; die: DieKind } | { kind: 'group'; counts: GroupCounts };

export interface RollCardProps {
  target: RollTarget;
  /** Each new value asks for a roll (the summary bar's Roll button, or a shake). */
  rollSignal: number;
  reducedMotion: boolean;
  onLanded: (rolls: DieRoll[], total: number, source: RollSource) => void;
  /** True when the pending roll signal came from a shake, for the shake achievement. */
  shakeSignal?: boolean;
  onClose: () => void;
  /** The menu setting: vibrate when the roll lands. */
  vibrate: boolean;
  /** Saved d20 critical counters, shown on the d20 roll card (#250). */
  d20Crits: D20Crits;
}

/** The dice a target rolls, smallest first. */
function diceOf(target: RollTarget): DieKind[] {
  return target.kind === 'single' ? [target.die] : expandGroup(target.counts);
}

function dieSize(count: number): number {
  if (count === 1) return 220;
  if (count <= 2) return 140;
  if (count <= 4) return 108;
  if (count <= 6) return 88;
  return 70;
}

/**
 * The full-screen roll card (#158), inside the app. The result is picked first with the shared
 * fair pick, then the dice tumble and land on it. With reduced motion the result shows at once.
 */
export function RollCard({ target, rollSignal, reducedMotion, onLanded, onClose, vibrate, shakeSignal = false, d20Crits }: RollCardProps) {
  const dice = diceOf(target);
  const [phase, setPhase] = useState<RollPhase>('idle');
  const [shown, setShown] = useState<DieRoll[] | null>(null);
  const [result, setResult] = useState<{ rolls: DieRoll[]; total: number } | null>(null);
  const [rollId, setRollId] = useState(0);
  // d2 stats (#250): off when the card opens, and gone with it when the card closes.
  const isD2 = target.kind === 'single' && target.die === 'd2';
  const isD20 = target.kind === 'single' && target.die === 'd20';
  const [statsOn, setStatsOn] = useState(false);
  const [d2Stats, setD2Stats] = useState(EMPTY_D2_STATS);
  // d2 Heads/Tails (#338): off when the card opens, and gone with it when the card closes, like Stats.
  const [headsTails, setHeadsTails] = useState(false);
  const timers = useRef<number[]>([]);
  const cardRef = useRef<HTMLDivElement>(null);
  const diceRef = useRef<HTMLButtonElement>(null);
  const busy = phase === 'rolling' || phase === 'settling';
  // Escape closes the card, but not mid-roll. A stable handler keeps the focus trap from re-running.
  const busyRef = useRef(false);
  const closeRef = useRef(onClose);
  useEffect(() => {
    busyRef.current = busy;
    closeRef.current = onClose;
  });
  const closeIfIdle = useCallback(() => {
    if (!busyRef.current) closeRef.current();
  }, []);
  useFocusTrap(true, cardRef, closeIfIdle, diceRef);

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  // What started each roll: a tap on the die, or a shake (the signal effect below).
  const source = useRef<RollSource>('tap');
  const roll = useCallback(() => {
    const attempt = requestRoll(source.current, busy);
    // Used up or dropped: whatever happens, no label is left for a later roll.
    source.current = attempt.pending;
    if (attempt.source === null) return;
    const from = attempt.source;
    const outcome =
      target.kind === 'single'
        ? (() => {
            const one = rollDie(target.die, randomIndex);
            return { rolls: [one], total: one.value };
          })()
        : rollGroup(target.counts, randomIndex);
    const land = () => {
      setShown(outcome.rolls);
      setResult(outcome);
      setPhase('landed');
      onLanded(outcome.rolls, outcome.total, from);
      if (isD2 && statsOn) setD2Stats((stats) => countD2(stats, outcome.total));
      buzz(vibrate);
    };
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setResult(null);
    setRollId((id) => id + 1);
    if (reducedMotion) {
      land();
      return;
    }
    setPhase('rolling');
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    // The flicker is only for show; the result was already picked above.
    for (const ms of [0, ...flickerTimes()]) at(ms, () => setShown(outcome.rolls.map((r) => rollDie(r.die, randomIndex))));
    at(FLICKER_END_MS, () => {
      setShown(outcome.rolls);
      setPhase('settling');
    });
    at(ROLL_MS, land);
  }, [busy, target, reducedMotion, onLanded, vibrate, isD2, statsOn]);

  const lastSignal = useRef(0);
  useEffect(() => {
    if (rollSignal === lastSignal.current) return;
    lastSignal.current = rollSignal;
    source.current = shakeSignal ? 'shake' : 'tap';
    roll();
  }, [rollSignal, roll, shakeSignal]);

  const title = target.kind === 'single' ? target.die : formatGroup(target.counts);
  const size = dieSize(dice.length);
  const critical = target.kind === 'single' && result ? criticalOf(result.rolls[0]) : null;
  const animate = !reducedMotion;

  return (
    <div ref={cardRef} className="roll-card" role="dialog" aria-modal="true" aria-label={`Roll ${title}`} tabIndex={-1}>
      <div className="roll-card-header">
        <button type="button" className="secondary-btn roll-card-back" onClick={onClose} disabled={busy}>
          <ArrowLeft size={18} aria-hidden="true" />
          Back
        </button>
        <h2 className="roll-card-title">{title}</h2>
        {isD2 && (
          <div className="roll-card-d2-switches">
            <label className="switch-row">
              <span>Heads/Tails</span>
              <input
                type="checkbox"
                role="switch"
                className="switch"
                checked={headsTails}
                onChange={(e) => setHeadsTails(e.target.checked)}
              />
            </label>
            <label className="switch-row">
              <span>Stats</span>
              <input
                type="checkbox"
                role="switch"
                className="switch"
                checked={statsOn}
                onChange={(e) => {
                  // Switching on starts from zero; switching off clears the counts.
                  setStatsOn(e.target.checked);
                  setD2Stats(EMPTY_D2_STATS);
                }}
              />
            </label>
          </div>
        )}
      </div>
      <button ref={diceRef} type="button" className="roll-card-dice" onClick={roll} aria-label={`Roll ${title}`} aria-disabled={busy}>
        {dice.map((die, i) => (
          <span key={`${rollId}-${i}`} className="roll-card-slot">
            <RolledDie roll={{ die }} headsTails={isD2 && headsTails} shown={shown?.[i] ?? null} phase={phase} size={size} index={i} animate={animate} />
            {target.kind === 'group' && phase === 'landed' && shown?.[i] && criticalOf(shown[i]) && (
              <CriticalText critical={criticalOf(shown[i])!} small animate={animate} />
            )}
          </span>
        ))}
      </button>
      <div className="roll-card-result" aria-live="polite">
        {critical && <CriticalText critical={critical} animate={animate} />}
        {result && target.kind === 'group' && <p className="roll-card-sum">{formatGroupResult(result)}</p>}
        {result && target.kind === 'single' && <span className="visually-hidden">Rolled {isD2 ? d2FaceLabel(result.total, headsTails) : result.total}</span>}
        {!result && !busy && <p className="muted">Tap the {dice.length > 1 ? 'dice' : 'die'} to roll</p>}
        {isD2 && statsOn && <D2StatsLine stats={d2Stats} headsTails={headsTails} />}
        {isD20 && (
          <p className="crit-counts">
            <span className="crit-count is-success">Critical success: {d20Crits.successes}</span>
            <span className="crit-count is-failure">Critical failure: {d20Crits.failures}</span>
          </p>
        )}
      </div>
    </div>
  );
}

function CriticalText({ critical, small, animate }: { critical: 'success' | 'failure'; small?: boolean; animate: boolean }) {
  return (
    <p className={`critical-text is-${critical}${small ? ' is-small' : ''}${animate ? ' is-shining' : ''}`}>
      {critical === 'success' ? 'Critical success' : 'Critical failure'}
    </p>
  );
}

/** d2 stats (#250): how many 1s and 2s, with their shares, colored by how even they are. */
function D2StatsLine({ stats, headsTails }: { stats: ReturnType<typeof countD2>; headsTails: boolean }) {
  const labels = d2StatsLabels(headsTails);
  const percents = d2Percents(stats);
  const tone = d2Tone(stats);
  const share = (value: number) => (percents ? ` (${formatPercent(value)})` : '');
  return (
    <p className={`d2-stats${tone ? ` is-${tone}` : ''}`}>
      <span>{labels.ones}: {stats.ones}{share(percents?.ones ?? 0)}</span>
      <span>{labels.twos}: {stats.twos}{share(percents?.twos ?? 0)}</span>
    </p>
  );
}
