/**
 * Barcode lookup order and what the add form's Barcode field starts with (#196). Pure TypeScript with
 * no React or Vite imports, so `node --test` can run it.
 *
 * Order for a scanned or typed barcode:
 *   1. The user's own saved foods. Their entry is more accurate for them, and a match skips the network.
 *   2. The device cache, then the relay (USDA FoodData Central). Both are inside `client`
 *      (`withDeviceCache`), which only keeps foods it found, never a miss.
 */
import { normalizeBarcode, upcKey, type FdcFood, type FoodLookupClient } from './foodSearch.ts';
import type { FoodItem } from './storage.ts';

export type BarcodeLookup =
  | { source: 'saved'; food: FoodItem }
  | { source: 'usda'; food: FdcFood }
  /** Neither the saved foods nor USDA know this barcode. */
  | { source: 'none' };

/** A barcode with every leading zero dropped, the way the relay and the cache key compare codes. Null when it isn't a barcode. */
export function barcodeCompareKey(code: string): string | null {
  const n = normalizeBarcode(code);
  return n ? upcKey(n) : null;
}

/**
 * The saved food with this barcode, compared with every leading zero dropped on both sides (so a food saved
 * with the 11-digit `12345678905` matches a scan of `012345678905`). When several saved foods share the
 * barcode, the most recently used one wins, then the most recently created.
 */
export function findSavedFoodByBarcode(foods: readonly FoodItem[], code: string): FoodItem | null {
  const want = barcodeCompareKey(code);
  if (!want) return null;
  let best: FoodItem | null = null;
  for (const f of foods) {
    if (!f.barcode || barcodeCompareKey(f.barcode) !== want) continue;
    if (!best || f.lastUsedAt > best.lastUsedAt || (f.lastUsedAt === best.lastUsedAt && f.createdAt > best.createdAt)) best = f;
  }
  return best;
}

/** Looks a barcode up in the order above. Throws what `client.lookupUpc` throws (offline, busy, and so on). */
export async function lookUpBarcode(
  code: string,
  foods: readonly FoodItem[],
  client: FoodLookupClient,
  signal?: AbortSignal
): Promise<BarcodeLookup> {
  const normalized = normalizeBarcode(code);
  if (!normalized) throw new RangeError('Not a barcode');
  const saved = findSavedFoodByBarcode(foods, normalized);
  if (saved) return { source: 'saved', food: saved };
  const food = await client.lookupUpc(normalized, signal);
  return food ? { source: 'usda', food } : { source: 'none' };
}

/**
 * What the Barcode field starts with after a food is picked from search: the code scanned or typed in this
 * flow when there is one, since it matches the package in hand, otherwise the USDA entry's barcode.
 * Empty when neither exists.
 */
export function startingBarcode(scanned: string | null, usda: string): string {
  return (scanned && normalizeBarcode(scanned)) || (usda && normalizeBarcode(usda)) || '';
}

/** What the form's Barcode field means when saving: the normalized digits, nothing when empty, or `invalid`. */
export function barcodeFromField(text: string): { ok: true; barcode: string | null } | { ok: false } {
  if (!text.trim()) return { ok: true, barcode: null };
  const code = normalizeBarcode(text);
  return code ? { ok: true, barcode: code } : { ok: false };
}

/** How one barcode lookup ended, for remembering an unmatched scanned code. */
export type LookupOutcome = 'start' | 'saved' | 'usda' | 'miss' | 'error';

/**
 * The code remembered from this flow for the "scanned code wins" rule (#196 review). Only a lookup that
 * found nothing (neither the saved foods nor USDA) remembers its code: it is the unmatched package in hand.
 * A new lookup starts over, and a lookup that found a food forgets any earlier miss, so a stale code can't be
 * attached to an unrelated food.
 */
export function scannedAfterLookup(code: string, outcome: LookupOutcome): string | null {
  return outcome === 'miss' ? code : null;
}

/**
 * The Barcode field after a lookup misses. A saved food open for editing (`foodId` set) keeps a barcode it
 * already has; otherwise the field starts with the unmatched code.
 */
export function fieldAfterMiss(field: string, foodId: string | null, code: string): string {
  return foodId && field.trim() ? field : code;
}
