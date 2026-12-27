/** Shared bulk-purchase quoting and multiplier cycling for all leveled upgrades. */
export const BUY_MULTS = [1, 2, 5, 10, 100, 'max'] as const;
export type BuyMult = (typeof BUY_MULTS)[number];

export function nextBuyMult(current: BuyMult): BuyMult {
  const i = BUY_MULTS.indexOf(current);
  return BUY_MULTS[(i + 1) % BUY_MULTS.length]!;
}

export function formatBuyMult(mult: BuyMult): string {
  return mult === 'max' ? 'MAX' : `×${mult}`;
}

export function parseBuyMult(value: unknown, legacyBuyTen = false): BuyMult {
  if ((BUY_MULTS as readonly unknown[]).includes(value)) return value as BuyMult;
  return legacyBuyTen ? 10 : 1;
}

export interface BulkQuote {
  /** Exact number of levels that will be bought (0 when disabled). */
  count: number;
  /** Total cost to show on the button (null when at max or when fixed ×N exceeds remaining levels). */
  cost: number | null;
  /** True only when the player can buy this exact quote right now. */
  can: boolean;
  /** True when level >= max. */
  atMax: boolean;
  /** True when a fixed ×N multiplier exceeds the levels remaining below max. */
  exceedsCap: boolean;
}

/**
 * Computes the displayed cost, buyable count, and affordability for a bulk upgrade button.
 * - Fixed ×N buys all N levels atomically: disabled if fewer than N levels remain or balance < total.
 * - MAX buys as many affordable levels as fit up to max: disabled when 0 levels are affordable.
 */
export function quoteBulk(
  level: number,
  max: number,
  balance: number,
  mult: BuyMult,
  costAt: (lv: number) => number | null
): BulkQuote {
  const remaining = max - level;
  if (remaining <= 0) return { count: 0, cost: null, can: false, atMax: true, exceedsCap: false };

  if (mult === 'max') {
    let total = 0;
    let count = 0;
    while (count < remaining) {
      const c = costAt(level + count);
      if (c === null || total + c > balance) break;
      total += c;
      count++;
    }
    if (count > 0) return { count, cost: total, can: true, atMax: false, exceedsCap: false };
    const next = costAt(level);
    return { count: 0, cost: next, can: false, atMax: false, exceedsCap: false };
  }

  if (remaining < mult) return { count: 0, cost: null, can: false, atMax: false, exceedsCap: true };

  let total = 0;
  for (let n = 0; n < mult; n++) {
    const c = costAt(level + n);
    if (c === null) return { count: 0, cost: null, can: false, atMax: false, exceedsCap: true };
    total += c;
  }
  const can = balance >= total;
  return { count: can ? mult : 0, cost: total, can, atMax: false, exceedsCap: false };
}

export interface DualBulkQuote {
  count: number;
  clicks: number | null;
  shares: number | null;
  can: boolean;
  atMax: boolean;
  exceedsCap: boolean;
}

/** Dual-currency bulk quote (for Clicks + Shares leveled rows like AGENTS.md and Agent Skills). */
export function quoteBulkDual(
  level: number,
  max: number,
  clicks: number,
  shares: number,
  mult: BuyMult,
  costAt: (lv: number) => { clicks: number; shares: number } | null
): DualBulkQuote {
  const remaining = max - level;
  if (remaining <= 0) return { count: 0, clicks: null, shares: null, can: false, atMax: true, exceedsCap: false };

  if (mult === 'max') {
    let tc = 0;
    let ts = 0;
    let count = 0;
    while (count < remaining) {
      const c = costAt(level + count);
      if (c === null || tc + c.clicks > clicks || ts + c.shares > shares) break;
      tc += c.clicks;
      ts += c.shares;
      count++;
    }
    if (count > 0) return { count, clicks: tc, shares: ts, can: true, atMax: false, exceedsCap: false };
    const next = costAt(level);
    return { count: 0, clicks: next?.clicks ?? null, shares: next?.shares ?? null, can: false, atMax: false, exceedsCap: false };
  }

  if (remaining < mult) return { count: 0, clicks: null, shares: null, can: false, atMax: false, exceedsCap: true };

  let tc = 0;
  let ts = 0;
  for (let n = 0; n < mult; n++) {
    const c = costAt(level + n);
    if (c === null) return { count: 0, clicks: null, shares: null, can: false, atMax: false, exceedsCap: true };
    tc += c.clicks;
    ts += c.shares;
  }
  const can = clicks >= tc && shares >= ts;
  return { count: can ? mult : 0, clicks: tc, shares: ts, can, atMax: false, exceedsCap: false };
}
