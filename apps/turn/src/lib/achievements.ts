/**
 * Turn's achievements (#220). Pure TypeScript, so `node --test` can run it. The shared engine
 * (`createAchievements` in @hp/shared) stores and shows them; this file only says which ones an event earns.
 *
 * Critical Success and Critical Failure count only when a single d20 is rolled by itself: one die in the roll,
 * and that die is a d20. A d20 in a group with other dice, or two d20s, never counts.
 */
import type { AchievementDef } from '@hp/shared';
import { criticalOf, type DieRoll } from './dice.ts';

export type TurnAchievementId =
  | 'first-roll'
  | 'first-spin'
  | 'first-shake'
  | 'first-swipe'
  | 'first-saved-list'
  | 'critical-success'
  | 'critical-failure'
  | 'fully-loaded';

export const TURN_ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'first-roll', name: 'Let It Roll', hint: 'Rolled dice for the first time.' },
  { id: 'first-spin', name: 'Round We Go', hint: 'Spun the wheel for the first time.' },
  { id: 'first-shake', name: 'Shake It Up', hint: 'Rolled by shaking for the first time.' },
  { id: 'first-swipe', name: 'Flick', hint: 'Spun the wheel with a swipe for the first time.' },
  { id: 'first-saved-list', name: 'Listed', hint: 'Saved a wheel list for the first time.' },
  { id: 'critical-success', name: 'Critical Success', hint: 'Rolled a natural 20 on a single d20, rolled by itself.' },
  { id: 'critical-failure', name: 'Critical Failure', hint: 'Rolled a natural 1 on a single d20, rolled by itself.' },
  { id: 'fully-loaded', name: 'Fully Loaded', hint: 'Filled a wheel to the 12-entry max.' },
];

export const WHEEL_MAX_ENTRIES = 12;

/** The achievements a landed dice roll earns. `source` says what started the roll. */
export function rollAchievements(rolls: readonly DieRoll[], source: 'tap' | 'shake'): TurnAchievementId[] {
  if (rolls.length === 0) return [];
  const out: TurnAchievementId[] = ['first-roll'];
  if (source === 'shake') out.push('first-shake');
  if (rolls.length === 1) {
    const critical = criticalOf(rolls[0]);
    if (critical === 'success') out.push('critical-success');
    if (critical === 'failure') out.push('critical-failure');
  }
  return out;
}

/** The achievements a finished wheel spin earns. `source` says what started the spin. */
export function spinAchievements(source: 'button' | 'swipe'): TurnAchievementId[] {
  return source === 'swipe' ? ['first-spin', 'first-swipe'] : ['first-spin'];
}

/** The achievements a successful list save earns. */
export function savedListAchievements(): TurnAchievementId[] {
  return ['first-saved-list'];
}

/** The achievements a wheel earns when it holds `entryCount` entries. */
export function wheelAchievements(entryCount: number): TurnAchievementId[] {
  return entryCount >= WHEEL_MAX_ENTRIES ? ['fully-loaded'] : [];
}
