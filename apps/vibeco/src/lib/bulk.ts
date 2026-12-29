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

export function parseBuyMult(value: unknown): BuyMult {
  if ((BUY_MULTS as readonly unknown[]).includes(value)) return value as BuyMult;
  return 1;
}
