/**
 * Barcode lookup order and what the add form's Barcode field starts with (#196). Pure TypeScript with
 * no React or Vite imports, so `node --test` can run it.
 *
 * Order for a scanned or typed barcode:
 *   1. The user's own saved foods. Their entry is more accurate for them, and a match skips the network.
 *   2. The device cache, then the relay (USDA FoodData Central). Both are inside `client`
 *      (`withDeviceCache`), which only keeps foods it found, never a miss.
 */
import { normalizeBarcode, type FdcFood, type FoodLookupClient } from './foodSearch.ts';
import type { FoodItem } from './storage.ts';

export type BarcodeLookup =
  | { source: 'saved'; food: FoodItem }
  | { source: 'usda'; food: FdcFood }
  /** Neither the saved foods nor USDA know this barcode. */
  | { source: 'none' };

/**
 * The saved food with this barcode. Both sides are compared in the normalized form. When several saved
 * foods share the barcode, the most recently used one wins, then the most recently created.
 */
export function findSavedFoodByBarcode(foods: readonly FoodItem[], code: string): FoodItem | null {
  const want = normalizeBarcode(code);
  if (!want) return null;
  let best: FoodItem | null = null;
  for (const f of foods) {
    if (!f.barcode || normalizeBarcode(f.barcode) !== want) continue;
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
