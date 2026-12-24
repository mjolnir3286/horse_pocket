/**
 * d100 Slot mode: a 3-reel slot machine on the single d100 roll card. Pure TypeScript, so
 * `node --test` can run it. The result is picked first with Turn's usual d100 roll (`rollDie`),
 * then the reels spin and stop on its three digits, right to left.
 */
import { rollDie, type DieRoll, type RandomIndex } from './dice.ts';

/** Reel order as drawn, left to right. */
export const SLOT_REELS = ['hundreds', 'tens', 'ones'] as const;
export type SlotReel = (typeof SLOT_REELS)[number];

export interface SlotRoll {
  value: number;
  /** The three digits shown: 1 is 0 0 1, 42 is 0 4 2, 100 is 1 0 0. */
  digits: Record<SlotReel, number>;
  /** The d100 faces behind the value, so the roll card's Last and achievements see a normal d100 roll. */
  roll: DieRoll;
}

/** Splits a d100 result (1 to 100) into hundreds, tens and ones. */
export function slotDigits(value: number): Record<SlotReel, number> {
  const v = Math.max(1, Math.min(100, Math.trunc(value)));
  return { hundreds: Math.floor(v / 100), tens: Math.floor(v / 10) % 10, ones: v % 10 };
}

/** Rolls the slot: a fair d100, 1 to 100. */
export function rollSlot(random: RandomIndex): SlotRoll {
  const roll = rollDie('d100', random);
  return { value: roll.value, digits: slotDigits(roll.value), roll };
}

/** A 100 is the jackpot. */
export function isJackpot(value: number): boolean {
  return value === 100;
}

/** When each reel stops, in ms from the pull: ones first, then tens, then hundreds. */
export const SLOT_STOP_MS: Record<SlotReel, number> = { ones: 600, tens: 1000, hundreds: 1400 };
/** Extra wait before the hundreds reel stops when ones and tens both show 0, for the jackpot beat. */
export const SLOT_JACKPOT_BEAT_MS = 350;
/** How long a stopping reel takes to settle onto its digit. */
export const SLOT_SETTLE_MS = 300;

/** The stop times for a result. When ones and tens land on 0, the hundreds reel waits a beat longer. */
export function slotStopTimes(value: number): Record<SlotReel, number> {
  const digits = slotDigits(value);
  const beat = digits.ones === 0 && digits.tens === 0 ? SLOT_JACKPOT_BEAT_MS : 0;
  return { ones: SLOT_STOP_MS.ones, tens: SLOT_STOP_MS.tens, hundreds: SLOT_STOP_MS.hundreds + beat };
}

/** When the whole spin is over: the hundreds reel has settled. */
export function slotEndMs(value: number): number {
  return slotStopTimes(value).hundreds + SLOT_SETTLE_MS;
}

/** The reels in the order they stop. */
export const SLOT_STOP_ORDER: readonly SlotReel[] = ['ones', 'tens', 'hundreds'];

/** How far down the lever must be pulled, as a share of its travel, to count as a pull. */
export const LEVER_THRESHOLD = 0.6;

/** True when a drag released at this share of the lever's travel pulls it. */
export function leverPulled(progress: number): boolean {
  return progress >= LEVER_THRESHOLD;
}

/** Light vibration ticks while the reels spin: one every this many ms. */
export const SLOT_SPIN_TICK_MS = 100;
