import { useCallback, useEffect, useRef, useState } from 'react';
import { FullScreenView, randomIndex } from '@hp/shared';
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
  type SlotStats,
} from '../lib/stats';
import { requestRoll, type RollSource } from '../lib/rollSource';
import { FRESH_TURN, YACHT_DICE, YACHT_ROLLS, canEndTurn, canHold, endTurn, tapRollArea, toggleHold, yachtReference, type YachtTurn } from '../lib/yacht';

export type { RollSource };
import { RolledDie, type RollPhase } from './RolledDie';
import { SlotMachine } from './SlotMachine';
import type { SlotRoll } from '../lib/slot';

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
  /** Saved d100 Slot stats, shown on the d100 roll card in Slot mode. */
  slotStats: SlotStats;
  /** A Slot pull landed. */
  onSlotLanded: (value: number) => void;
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
export function RollCard({ target, rollSignal, reducedMotion, onLanded, onClose, vibrate, shakeSignal = false, d20Crits, slotStats, onSlotLanded }: RollCardProps) {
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
  const diceRef = useRef<HTMLElement>(null);
  // Yacht mode on the d6 (#367): off when the card opens, and gone with it when the card closes, like the d2 switches.
  const isD6 = target.kind === 'single' && target.die === 'd6';
  const [yachtOn, setYachtOn] = useState(false);
  const [yacht, setYacht] = useState<YachtTurn>(FRESH_TURN);
  const yachtNow = useRef(yacht);
  const setYachtTurn = (next: YachtTurn) => {
    yachtNow.current = next;
    setYacht(next);
  };
  // Which dice were held when the current Yacht roll started, so they stay still while the others tumble.
  const [heldAtRoll, setHeldAtRoll] = useState<boolean[]>(FRESH_TURN.held);
  const yachtActive = isD6 && yachtOn;
  // Slot mode on the d100: a 3-reel slot machine with a pull lever. Off each time the card opens, like Yacht.
  const isD100 = target.kind === 'single' && target.die === 'd100';
  const [slotOn, setSlotOn] = useState(false);
  const [slotBusy, setSlotBusy] = useState(false);
  const slotActive = isD100 && slotOn;
  const busy = phase === 'rolling' || phase === 'settling';
  // FullScreenView traps focus, locks background scroll, and lets Escape or Back close the card (#404).

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  // What started each roll: a tap on the die, or a shake (the signal effect below).
  const source = useRef<RollSource>('tap');
  const roll = useCallback(() => {
    const attempt = requestRoll(source.current, busy || slotBusy);
    // Used up or dropped: whatever happens, no label is left for a later roll.
    source.current = attempt.pending;
    if (attempt.source === null) return;
    const from = attempt.source;
    // In Slot mode the Slot machine takes the roll signal itself (a shake).
    if (slotActive) return;
    if (yachtActive) {
      const step = tapRollArea(yachtNow.current, randomIndex);
      if (!step.rolled) {
        // After roll 3, or with all 5 dice held, the tap or shake does nothing.
        return;
      }
      setHeldAtRoll(yachtNow.current.held);
      setYachtTurn(step.turn);
    }
    const outcome =
      yachtActive
        ? (() => {
            const rolls: DieRoll[] = (yachtNow.current.dice ?? []).map((value) => ({ die: 'd6', value }));
            return { rolls, total: rolls.reduce((sum, r) => sum + r.value, 0) };
          })()
        : target.kind === 'single'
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
  }, [busy, target, reducedMotion, onLanded, vibrate, isD2, statsOn, yachtActive, slotActive, slotBusy]);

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
    <FullScreenView
      open
      onClose={onClose}
      title={title}
      backDisabled={busy || slotBusy}
      className="roll-view"
      headerActions={
        isD6 || isD2 || isD100 ? (
          <>
        {isD6 && (
          <div className="roll-card-d2-switches">
            <label className="switch-row">
              <span>Yacht</span>
              <input
                type="checkbox"
                role="switch"
                className="switch"
                checked={yachtOn}
                disabled={busy}
                onChange={(e) => {
                  // Switching on or off starts a fresh turn.
                  setYachtOn(e.target.checked);
                  setYachtTurn(FRESH_TURN);
                  setShown(null);
                  setResult(null);
                  setPhase('idle');
                }}
              />
            </label>
          </div>
        )}
        {isD100 && (
          <div className="roll-card-d2-switches">
            <label className="switch-row">
              <span>Slot</span>
              <input
                type="checkbox"
                role="switch"
                className="switch"
                checked={slotOn}
                disabled={busy || slotBusy}
                onChange={(e) => {
                  setSlotOn(e.target.checked);
                  setShown(null);
                  setResult(null);
                  setPhase('idle');
                }}
              />
            </label>
          </div>
        )}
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
          </>
        ) : undefined
      }
    >
      {slotActive ? (
        <SlotMachine
          reducedMotion={reducedMotion}
          vibrate={vibrate}
          random={randomIndex}
          rollSignal={rollSignal}
          shakeSignal={shakeSignal}
          onBusyChange={setSlotBusy}
          onLanded={(res: SlotRoll, shake: boolean) => {
            onLanded([res.roll], res.value, shake ? 'shake' : 'tap');
            onSlotLanded(res.value);
          }}
        />
      ) : yachtActive ? (
        <YachtDice
          areaRef={diceRef}
          turn={yacht}
          shown={shown}
          phase={phase}
          busy={busy}
          heldAtRoll={heldAtRoll}
          rollId={rollId}
          animate={!reducedMotion}
          onRoll={roll}
          onToggleHold={(i) => setYachtTurn(toggleHold(yachtNow.current, i))}
        />
      ) : (
      <button ref={(el) => { diceRef.current = el; }} type="button" className="roll-card-dice" onClick={roll} aria-label={`Roll ${title}`} aria-disabled={busy}>
        {dice.map((die, i) => (
          <span key={`${rollId}-${i}`} className="roll-card-slot">
            <RolledDie roll={{ die }} headsTails={isD2 && headsTails} shown={shown?.[i] ?? null} phase={phase} size={size} index={i} animate={animate} />
            {target.kind === 'group' && phase === 'landed' && shown?.[i] && criticalOf(shown[i]) && (
              <CriticalText critical={criticalOf(shown[i])!} small animate={animate} />
            )}
          </span>
        ))}
      </button>
      )}
      <div className="roll-card-result" aria-live="polite">
        {critical && <CriticalText critical={critical} animate={animate} />}
        {result && target.kind === 'group' && <p className="roll-card-sum">{formatGroupResult(result)}</p>}
        {result && target.kind === 'single' && <span className="visually-hidden">Rolled {isD2 ? d2FaceLabel(result.total, headsTails) : result.total}</span>}
        {yachtActive && !busy && (
          <>
            <p className="yacht-rolls">{yacht.rolls}/{YACHT_ROLLS}</p>
            {yacht.rolls === 0 && <p className="muted">Tap the dice to roll</p>}
            {canEndTurn(yacht) && (
              <button
                type="button"
                className="secondary-btn pill-btn yacht-end-turn"
                onClick={(e) => {
                  e.stopPropagation();
                  setYachtTurn(endTurn(yachtNow.current));
                  setShown(null);
                  setResult(null);
                  setPhase('idle');
                }}
              >
                End turn
              </button>
            )}
          </>
        )}
        {yachtActive && !busy && yacht.dice && <YachtHands turn={yacht} />}
        {!yachtActive && !slotActive && !result && !busy && <p className="muted">Tap the {dice.length > 1 ? 'dice' : 'die'} to roll</p>}
        {isD2 && statsOn && <D2StatsLine stats={d2Stats} headsTails={headsTails} />}
        {slotActive && !slotBusy && (
          <p className="crit-counts slot-stats">
            <span className="crit-count">Pulls: {slotStats.pulls}</span>
            <span className="crit-count is-success">Jackpots: {slotStats.jackpots}</span>
          </p>
        )}
        {isD20 && (
          <p className="crit-counts">
            <span className="crit-count is-success">Critical success: {d20Crits.successes}</span>
            <span className="crit-count is-failure">Critical failure: {d20Crits.failures}</span>
          </p>
        )}
      </div>
    </FullScreenView>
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

/** Size of each of the 5 Yacht dice, so they fit in one row on a 360px phone. */
const YACHT_DIE_SIZE = 54;

/** The 5 Yacht dice (#367). Tap the area to roll; after roll 1 or 2, tap a die to hold it. After roll 3 a tap does nothing. */
function YachtDice({
  areaRef,
  turn,
  shown,
  phase,
  busy,
  heldAtRoll,
  rollId,
  animate,
  onRoll,
  onToggleHold,
}: {
  areaRef: React.RefObject<HTMLElement | null>;
  turn: YachtTurn;
  shown: DieRoll[] | null;
  phase: RollPhase;
  busy: boolean;
  heldAtRoll: boolean[];
  rollId: number;
  animate: boolean;
  onRoll: () => void;
  onToggleHold: (index: number) => void;
}) {
  const landed = phase === 'landed';
  const holdable = landed && canHold(turn);
  return (
    <div
      ref={(el) => {
        areaRef.current = el;
      }}
      className="roll-card-dice yacht-dice"
      role="group"
      aria-label="Yacht dice"
      tabIndex={0}
      onClick={onRoll}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onRoll();
        }
      }}
    >
      {Array.from({ length: YACHT_DICE }, (_, i) => {
        const value = turn.dice?.[i];
        const held = turn.held[i];
        // A held die kept its face from the previous roll, so it doesn't tumble on a reroll.
        const still = busy && turn.rolls > 1 && heldAtRoll[i];
        let face: DieRoll | null = null;
        if (value !== undefined) {
          face = busy && !still ? (shown?.[i] ?? null) : { die: 'd6', value };
        }
        return (
          <button
            key={still ? 'held-' + turn.rolls + '-' + i : rollId + '-' + i}
            type="button"
            className={'roll-card-slot yacht-die' + (held && landed ? ' is-held' : '')}
            aria-pressed={holdable ? held : undefined}
            aria-label={'Die ' + (i + 1) + (value !== undefined && landed ? ', ' + value : '') + (held && landed ? ', held' : '')}
            onClick={(e) => {
              e.stopPropagation();
              if (busy) return;
              if (holdable) onToggleHold(i);
              else onRoll();
            }}
          >
            <RolledDie roll={{ die: 'd6' }} shown={face} phase={still ? 'landed' : phase} size={YACHT_DIE_SIZE} index={i} animate={animate && !still} />
          </button>
        );
      })}
    </div>
  );
}

/** Yacht hand reference (#367): matched hands, and close targets while a roll is left. */
function YachtHands({ turn }: { turn: YachtTurn }) {
  const { matched, close } = yachtReference(turn);
  if (matched.length === 0 && close.length === 0) return null;
  return (
    <div className="yacht-hands">
      {matched.length > 0 && (
        <p className="yacht-hands-row">
          <span className="yacht-hands-label">Made</span>
          {matched.map((hand) => (
            <span key={hand} className="yacht-hand is-matched">
              {hand}
            </span>
          ))}
        </p>
      )}
      {close.length > 0 && (
        <p className="yacht-hands-row">
          <span className="yacht-hands-label">Close</span>
          {close.map((hand) => (
            <span key={hand} className="yacht-hand is-close">
              {hand}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
