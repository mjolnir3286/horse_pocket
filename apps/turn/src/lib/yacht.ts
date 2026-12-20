/**
 * Yacht mode on the d6 roll screen (#367): 5 d6, up to 3 rolls a turn, tap a die to hold it.
 * Pure TypeScript, so `node --test` can run it.
 */
import { rollDie, type RandomIndex } from './dice.ts';

export const YACHT_DICE = 5;
export const YACHT_ROLLS = 3;

export interface YachtTurn {
  /** Rolls made this turn, 0 to 3. */
  rolls: number;
  /** The five faces, or null before the turn's first roll. */
  dice: number[] | null;
  /** Which dice are held out of the next reroll. */
  held: boolean[];
}

export const FRESH_TURN: YachtTurn = { rolls: 0, dice: null, held: Array.from({ length: YACHT_DICE }, () => false) };

/** After the third roll the turn is over: the hand stays until End turn starts a fresh turn. */
export function turnOver(turn: YachtTurn): boolean {
  return turn.rolls >= YACHT_ROLLS;
}

/** Dice can be held after roll 1 or 2, once they have landed. */
export function canHold(turn: YachtTurn): boolean {
  return turn.dice !== null && turn.rolls >= 1 && !turnOver(turn);
}

export function toggleHold(turn: YachtTurn, index: number): YachtTurn {
  if (!canHold(turn) || index < 0 || index >= YACHT_DICE) return turn;
  return { ...turn, held: turn.held.map((held, i) => (i === index ? !held : held)) };
}

/** All five dice are held, so a reroll would move nothing. */
export function allHeld(turn: YachtTurn): boolean {
  return turn.dice !== null && turn.held.every(Boolean);
}

/**
 * A tap (or shake) on the roll area. It rolls the dice that aren't held while a roll is left.
 * After the third roll, or when all five dice are held, it does nothing: the turn stays as it is.
 */
export function tapRollArea(turn: YachtTurn, random: RandomIndex): { turn: YachtTurn; rolled: boolean } {
  if (turnOver(turn) || allHeld(turn)) return { turn, rolled: false };
  const previous = turn.dice;
  const dice = Array.from({ length: YACHT_DICE }, (_, i) =>
    previous && turn.held[i] ? previous[i] : rollDie('d6', random).value
  );
  return { turn: { rolls: turn.rolls + 1, dice, held: turn.held }, rolled: true };
}

/** End turn can start a fresh turn once at least one roll has landed. */
export function canEndTurn(turn: YachtTurn): boolean {
  return turn.rolls >= 1;
}

/** End turn: a fresh turn (0/3, no dice, no holds), after roll 1, 2 or 3. Before roll 1 it changes nothing. */
export function endTurn(turn: YachtTurn): YachtTurn {
  return canEndTurn(turn) ? FRESH_TURN : turn;
}

export type YachtHand =
  | 'Pair'
  | 'Two Pair'
  | 'Three of a Kind'
  | 'Small Straight'
  | 'Full House'
  | 'Four of a Kind'
  | 'Large Straight'
  | 'Five of a Kind';

export const YACHT_HANDS: readonly YachtHand[] = [
  'Pair',
  'Two Pair',
  'Three of a Kind',
  'Small Straight',
  'Full House',
  'Four of a Kind',
  'Large Straight',
  'Five of a Kind',
];

function faceCounts(dice: readonly number[]): number[] {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const value of dice) counts[value]++;
  return counts;
}

/** How many different faces from `run` appear in the dice. */
function runLength(counts: number[], run: readonly number[]): number {
  return run.filter((face) => counts[face] > 0).length;
}

const SMALL_RUNS = [[1, 2, 3, 4], [2, 3, 4, 5], [3, 4, 5, 6]];
const LARGE_RUNS = [[1, 2, 3, 4, 5], [2, 3, 4, 5, 6]];

export function matchesHand(hand: YachtHand, dice: readonly number[]): boolean {
  const counts = faceCounts(dice);
  const most = Math.max(...counts);
  const pairs = counts.filter((count) => count >= 2).length;
  switch (hand) {
    case 'Pair':
      return most >= 2;
    case 'Two Pair':
      return pairs >= 2;
    case 'Three of a Kind':
      return most >= 3;
    case 'Small Straight':
      return SMALL_RUNS.some((run) => runLength(counts, run) === 4);
    case 'Full House':
      return counts.includes(3) && counts.includes(2);
    case 'Four of a Kind':
      return most >= 4;
    case 'Large Straight':
      return LARGE_RUNS.some((run) => runLength(counts, run) === 5);
    case 'Five of a Kind':
      return most >= 5;
  }
}

/**
 * Not matched yet, but one good roll of the other dice could make it: the hand is one step away.
 * Used as a quick reference on rolls 1 and 2.
 */
export function closeToHand(hand: YachtHand, dice: readonly number[]): boolean {
  if (matchesHand(hand, dice)) return false;
  const counts = faceCounts(dice);
  const most = Math.max(...counts);
  const pairs = counts.filter((count) => count >= 2).length;
  switch (hand) {
    case 'Pair':
      return false;
    case 'Two Pair':
      // One pair (or three of a kind) and another die to match.
      return pairs === 1 && most <= 3;
    case 'Three of a Kind':
      return most === 2;
    case 'Small Straight':
      return SMALL_RUNS.some((run) => runLength(counts, run) === 3);
    case 'Full House':
      // Three of a kind without its pair, or two pairs and a spare die.
      return (counts.includes(3) && pairs === 1) || pairs === 2;
    case 'Four of a Kind':
      return most === 3;
    case 'Large Straight':
      return LARGE_RUNS.some((run) => runLength(counts, run) === 4);
    case 'Five of a Kind':
      return most === 4;
  }
}

export interface YachtReference {
  matched: YachtHand[];
  close: YachtHand[];
}

/** Matched hands, plus close target hands while a roll is left in the turn. */
export function yachtReference(turn: YachtTurn): YachtReference {
  if (!turn.dice) return { matched: [], close: [] };
  const dice = turn.dice;
  return {
    matched: YACHT_HANDS.filter((hand) => matchesHand(hand, dice)),
    close: turnOver(turn) ? [] : YACHT_HANDS.filter((hand) => closeToHand(hand, dice)),
  };
}
