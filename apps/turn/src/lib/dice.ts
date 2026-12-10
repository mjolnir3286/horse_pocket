/**
 * Dice rules for the Tabletop tab. Pure TypeScript: the random source is passed in, so the app
 * uses `randomIndex` from `@hp/shared` and tests can script the draws.
 */

/** Returns a whole number in [0, n), every value equally likely (`randomIndex` from `@hp/shared`). */
export type RandomIndex = (n: number) => number;

export type DieKind = 'd2' | 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20' | 'd100';

export const DICE: readonly DieKind[] = ['d2', 'd4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100'];

export const SIDES: Record<DieKind, number> = { d2: 2, d4: 4, d6: 6, d8: 8, d10: 10, d12: 12, d20: 20, d100: 100 };

/** Most dice in one group, so a group result still fits on a phone screen. */
export const MAX_GROUP_DICE = 10;

export interface DieRoll {
  die: DieKind;
  value: number;
  /** d100 only: the two d10 faces it is read from, tens ("00" to "90") and ones ("0" to "9"). */
  d100?: { tens: number; ones: number };
}

export type Critical = 'success' | 'failure' | null;

/**
 * Rolls one die. A d100 is two d10s, tens and ones, read the usual way: 00 + 0 is 100, otherwise
 * tens + ones (so 1 to 100, each equally likely).
 */
export function rollDie(die: DieKind, random: RandomIndex): DieRoll {
  if (die === 'd100') {
    const tens = random(10);
    const ones = random(10);
    return { die, value: tens === 0 && ones === 0 ? 100 : tens * 10 + ones, d100: { tens, ones } };
  }
  return { die, value: random(SIDES[die]) + 1 };
}

/** A d20 showing 20 is a critical success and a 1 a critical failure. Other dice have none. */
export function criticalOf(roll: Pick<DieRoll, 'die' | 'value'>): Critical {
  if (roll.die !== 'd20') return null;
  if (roll.value === 20) return 'success';
  if (roll.value === 1) return 'failure';
  return null;
}

/** How many of each die are in the group. Missing or 0 means none. */
export type GroupCounts = Partial<Record<DieKind, number>>;

export function groupSize(counts: GroupCounts): number {
  return DICE.reduce((sum, die) => sum + (counts[die] ?? 0), 0);
}

/** Adds one die (+1) or takes one away (-1), within 0 and the group cap. */
export function changeCount(counts: GroupCounts, die: DieKind, delta: 1 | -1): GroupCounts {
  const current = counts[die] ?? 0;
  if (delta > 0 && groupSize(counts) >= MAX_GROUP_DICE) return counts;
  const next = Math.max(0, current + delta);
  if (next === current) return counts;
  const copy = { ...counts };
  if (next === 0) delete copy[die];
  else copy[die] = next;
  return copy;
}

/** The group in dice notation, smallest die first: "2d6 + 1d8". Empty string for no dice. */
export function formatGroup(counts: GroupCounts): string {
  return DICE.filter((die) => (counts[die] ?? 0) > 0)
    .map((die) => `${counts[die]}${die}`)
    .join(' + ');
}

export interface GroupRoll {
  rolls: DieRoll[];
  total: number;
}

/** Every die in the group, one per entry, smallest first: { d8: 1, d6: 2 } is d6, d6, d8. */
export function expandGroup(counts: GroupCounts): DieKind[] {
  return DICE.flatMap((die) => Array.from({ length: counts[die] ?? 0 }, () => die));
}

/** Rolls every die in the group, smallest die first, and adds them up. */
export function rollGroup(counts: GroupCounts, random: RandomIndex): GroupRoll {
  const rolls = expandGroup(counts).map((die) => rollDie(die, random));
  return { rolls, total: rolls.reduce((sum, roll) => sum + roll.value, 0) };
}

/** "4 + 2 + 7 = 13", or just "13" for a single die. */
export function formatGroupResult(result: GroupRoll): string {
  if (result.rolls.length <= 1) return String(result.total);
  return `${result.rolls.map((roll) => roll.value).join(' + ')} = ${result.total}`;
}

/** A d100 tens face reads "00" to "90". */
export function tensLabel(tens: number): string {
  return `${tens}0`;
}
