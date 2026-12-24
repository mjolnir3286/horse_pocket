/**
 * Dice stats for the roll card (#250). Pure TypeScript with no React imports, so `node --test` can run it.
 *
 * d2 stats are session only: kept in memory on the d2 roll card, cleared and switched off when it closes.
 * d20 critical counters are saved user data (see `d20Crits` in `data.ts`).
 */

/** How many 1s and 2s the d2 has rolled since stats were switched on. */
export interface D2Stats {
  ones: number;
  twos: number;
}

export const EMPTY_D2_STATS: D2Stats = { ones: 0, twos: 0 };

/** Counts one d2 result. Other values are ignored. */
export function countD2(stats: D2Stats, value: number): D2Stats {
  if (value === 1) return { ...stats, ones: stats.ones + 1 };
  if (value === 2) return { ...stats, twos: stats.twos + 1 };
  return stats;
}

export type StatsTone = 'green' | 'amber' | 'red';

/** Share of each result, 0 to 100, or null before the first roll. */
export function d2Percents(stats: D2Stats): { ones: number; twos: number } | null {
  const total = stats.ones + stats.twos;
  if (total === 0) return null;
  return { ones: (stats.ones / total) * 100, twos: (stats.twos / total) * 100 };
}

/**
 * Color of the d2 stats (#250): red when the two shares differ by 5 points or more, otherwise
 * green when both are above 48%, otherwise amber (one is at or below 48%). Null before the first roll.
 */
export function d2Tone(stats: D2Stats): StatsTone | null {
  const p = d2Percents(stats);
  if (!p) return null;
  if (Math.abs(p.ones - p.twos) >= 5 - 1e-9) return 'red';
  if (p.ones > 48 && p.twos > 48) return 'green';
  return 'amber';
}

/** Whole-number percent for display. */
export function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}

/** Saved d100 Slot stats: pulls on the d100 Slot machine and how many landed on 100. */
export interface SlotStats {
  pulls: number;
  jackpots: number;
}

export const EMPTY_SLOT_STATS: SlotStats = { pulls: 0, jackpots: 0 };

/** Saved d20 critical counters: natural 20s and natural 1s on the d20 roll card. */
export interface D20Crits {
  successes: number;
  failures: number;
}

export const EMPTY_D20_CRITS: D20Crits = { successes: 0, failures: 0 };

/** Largest counter kept, so a broken value can't grow without bound. */
export const MAX_CRIT_COUNT = 1_000_000_000;

function cleanCount(raw: unknown): number {
  return typeof raw === 'number' && Number.isSafeInteger(raw) && raw >= 0 ? Math.min(raw, MAX_CRIT_COUNT) : 0;
}

/** Rebuilds the counters from known fields; anything missing or invalid reads as 0. */
export function sanitizeD20Crits(raw: unknown): D20Crits {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { ...EMPTY_D20_CRITS };
  const { successes, failures } = raw as { successes?: unknown; failures?: unknown };
  return { successes: cleanCount(successes), failures: cleanCount(failures) };
}

/** Adds one landed d20 result: a 20 is a critical success, a 1 a critical failure. */
export function countD20Crit(crits: D20Crits, value: number): D20Crits {
  if (value === 20) return { ...crits, successes: Math.min(crits.successes + 1, MAX_CRIT_COUNT) };
  if (value === 1) return { ...crits, failures: Math.min(crits.failures + 1, MAX_CRIT_COUNT) };
  return crits;
}

/**
 * d2 Heads/Tails (#338): a label-only choice on the single d2 roll card, off each time the card
 * opens and never saved. 1 reads Heads and 2 reads Tails; the rolled value is unchanged.
 */
export function d2FaceLabel(value: number, headsTails: boolean): string {
  if (!headsTails) return String(value);
  if (value === 1) return 'Heads';
  if (value === 2) return 'Tails';
  return String(value);
}

/** Labels for the two counts on the d2 stats line (#338). */
export function d2StatsLabels(headsTails: boolean): { ones: string; twos: string } {
  return headsTails ? { ones: 'Heads', twos: 'Tails' } : { ones: '1s', twos: '2s' };
}

/** Rebuilds the Slot stats from known fields; anything missing or invalid reads as 0, and jackpots never exceed pulls. */
export function sanitizeSlotStats(raw: unknown): SlotStats {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { ...EMPTY_SLOT_STATS };
  const { pulls, jackpots } = raw as { pulls?: unknown; jackpots?: unknown };
  const p = cleanCount(pulls);
  return { pulls: p, jackpots: Math.min(cleanCount(jackpots), p) };
}

/** Adds one landed Slot result: every pull counts, and a 100 is a jackpot. */
export function countSlotPull(stats: SlotStats, value: number): SlotStats {
  return {
    pulls: Math.min(stats.pulls + 1, MAX_CRIT_COUNT),
    jackpots: value === 100 ? Math.min(stats.jackpots + 1, MAX_CRIT_COUNT) : stats.jackpots,
  };
}
