/**
 * Food search and barcode lookup through the Horse Pocket relay (#40). The relay holds the USDA
 * FoodData Central key, so the app never sees one, and only the typed search text or the barcode
 * number leaves the device. Relay contract: issue #40 (Grok Bot's comment) and relay PR #185.
 *
 *   GET {relay}/usda/search?q=<text>&page=<n>  ->  { totalHits, page, pageSize, totalPages, foods: Food[] }
 *   GET {relay}/usda/upc/<8-14 digits>         ->  { food: Food }, or 404 when USDA has no match
 *
 * Pure TypeScript with no React or Vite imports, so `node --test` can run it. `fetch` is passed in:
 * the app passes the browser's, and local dev and tests pass the mock in foodSearchMock.ts.
 */
import { emptyNutrients, NUTRIENT_KEYS, type Nutrients } from './nutrition.ts';

/** One food as the relay returns it, rebuilt from known fields only. */
export interface FdcFood {
  fdcId: number;
  description: string;
  brandOwner: string | null;
  brandName: string | null;
  gtinUpc: string | null;
  dataType: string;
  servingSize: number | null;
  servingSizeUnit: string | null;
  householdServingFullText: string | null;
  /** Grams in one serving. Null when the serving isn't in grams or USDA gives none. */
  servingGrams: number | null;
  per100g: Nutrients;
  /** Null when the serving isn't in grams or USDA gives none. Generic foods only have per100g. */
  perServing: Nutrients | null;
}

export interface SearchPage {
  foods: FdcFood[];
  page: number;
  totalPages: number;
  totalHits: number;
}

export type LookupProblem = 'offline' | 'busy' | 'invalid' | 'unavailable';

export class LookupError extends Error {
  readonly problem: LookupProblem;
  constructor(problem: LookupProblem, message: string = problem) {
    super(message);
    this.name = 'LookupError';
    this.problem = problem;
  }
}

/** Search text the relay accepts: 1-100 characters after trimming. */
export const QUERY_MAX = 100;
/** The relay serves pages 1-20, 25 foods each. */
export const PAGE_MAX = 20;

export function cleanQuery(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

/** Barcode digits the relay accepts (8-14), or null. Spaces and hyphens are ignored; anything else fails. */
export function cleanUpc(text: string): string | null {
  const digits = text.replace(/[\s-]/g, '');
  return /^\d{8,14}$/.test(digits) ? digits : null;
}

/**
 * The one form of a barcode Shed saves, matches, and sends to the relay (#196). Spaces and hyphens go,
 * and only 8-14 digits pass. Some Android detectors report a 12-digit UPC-A as a 13-digit EAN-13 with a
 * leading 0, so a code longer than 12 digits that starts with 0 loses its leading zeros until it is
 * 12 digits (`0044000032029` becomes `044000032029`). EAN-8, UPC-E, and real EAN-13 codes are unchanged.
 * Null when it isn't a barcode.
 */
export function normalizeBarcode(text: string): string | null {
  let code = cleanUpc(text);
  if (!code) return null;
  while (code.length > 12 && code.startsWith('0')) code = code.slice(1);
  return code;
}

/**
 * UPC-E (8 digits: number system 0 or 1, six digits, check digit) written out as the 12-digit
 * UPC-A that USDA stores. Returns null when it isn't a UPC-E code.
 */
export function expandUpcE(code: string): string | null {
  if (!/^[01]\d{7}$/.test(code)) return null;
  const n = code[0];
  const d = code.slice(1, 7);
  const c = code[7];
  const last = d[5];
  let body: string;
  if (last === '0' || last === '1' || last === '2') body = `${d[0]}${d[1]}${last}0000${d[2]}${d[3]}${d[4]}`;
  else if (last === '3') body = `${d[0]}${d[1]}${d[2]}00000${d[3]}${d[4]}`;
  else if (last === '4') body = `${d[0]}${d[1]}${d[2]}${d[3]}00000${d[4]}`;
  else body = `${d[0]}${d[1]}${d[2]}${d[3]}${d[4]}0000${last}`;
  return `${n}${body}${c}`;
}

/** The same barcode with leading zeros dropped, for cache keys. The relay ignores leading zeros too. */
export const upcKey = (upc: string) => upc.replace(/^0+(?=\d)/, '');

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

function cleanNutrientSet(v: unknown): Nutrients | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const out = emptyNutrients();
  for (const k of NUTRIENT_KEYS) out[k] = num(o[k]);
  return out;
}

/** Rebuilds one food from the relay's JSON, keeping known fields only. Null when it has no id or name. */
export function cleanFdcFood(v: unknown): FdcFood | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const fdcId = num(o.fdcId);
  const description = text(o.description);
  if (fdcId == null || !description) return null;
  const perServing = cleanNutrientSet(o.perServing);
  const servingGrams = num(o.servingGrams);
  return {
    fdcId,
    description: description.slice(0, 200),
    brandOwner: text(o.brandOwner),
    brandName: text(o.brandName),
    gtinUpc: text(o.gtinUpc),
    dataType: text(o.dataType) ?? '',
    servingSize: num(o.servingSize),
    servingSizeUnit: text(o.servingSizeUnit),
    householdServingFullText: text(o.householdServingFullText),
    // Both or neither: a per-serving set only makes sense with the serving weight it was scaled to.
    servingGrams: perServing && servingGrams ? servingGrams : null,
    per100g: cleanNutrientSet(o.per100g) ?? emptyNutrients(),
    perServing: perServing && servingGrams ? perServing : null,
  };
}

export function cleanSearchPage(v: unknown, page: number): SearchPage {
  const o = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const foods = Array.isArray(o.foods) ? o.foods.map(cleanFdcFood).filter((f): f is FdcFood => f !== null) : [];
  const totalPages = Math.min(PAGE_MAX, Math.max(1, Math.floor(num(o.totalPages) ?? 1)));
  return { foods, page: Math.floor(num(o.page) ?? page) || page, totalPages, totalHits: Math.floor(num(o.totalHits) ?? foods.length) };
}

/** USDA writes many names in capitals ("OAT CEREAL"). Those read as "Oat cereal"; mixed case stays as it is. */
export function readableName(s: string): string {
  if (/[a-z]/.test(s)) return s;
  const lower = s.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/**
 * The name a picked food gets in the form and, once saved. Branded foods are "<brand> <description>",
 * with the brand name, or the brand owner when there's no brand name, so look-alike items stay distinct.
 * The brand isn't repeated when the description already starts with it ("Kellogg's Corn Flakes").
 * Generic foods keep the plain description.
 */
export function savedName(f: FdcFood): string {
  const description = readableName(f.description);
  const brand = brandOf(f);
  if (!brand) return description;
  const d = description.toLowerCase();
  const b = brand.toLowerCase();
  if (d === b || (d.startsWith(b) && !/[\p{L}\p{N}]/u.test(d.charAt(b.length)))) return description;
  return `${brand} ${description}`;
}

/** Brand to show: the brand name, else the owner. */
export function brandOf(f: FdcFood): string {
  const b = f.brandName ?? f.brandOwner;
  return b ? readableName(b) : '';
}

/** What the add form gets from a food. Matches the fields a label scan fills. */
export interface FoodFields {
  name: string;
  servingSize: string;
  servingGrams: number | null;
  per: Nutrients;
  /** True when USDA had no serving in grams, so the values are for 100 g and the user should check the serving. */
  per100g: boolean;
  /** The USDA entry's barcode in Shed's normalized form, or empty. The add form may use a scanned code instead (#196). */
  barcode: string;
}

/**
 * Picks per-serving values when the relay has them. Otherwise (generic foods, drinks served in ml,
 * or no serving) falls back to per 100 g with a 100 g serving, which the user can adjust. ml is never
 * treated as g.
 */
export function toFoodFields(f: FdcFood): FoodFields {
  const name = savedName(f);
  const barcode = (f.gtinUpc && normalizeBarcode(f.gtinUpc)) || '';
  if (f.perServing && f.servingGrams) {
    const household = f.householdServingFullText;
    const measured = f.servingSize != null && f.servingSizeUnit ? `${f.servingSize} ${f.servingSizeUnit.toLowerCase()}` : '';
    return { name, servingSize: household ?? measured, servingGrams: f.servingGrams, per: { ...f.perServing }, per100g: false, barcode };
  }
  return { name, servingSize: '100 g', servingGrams: 100, per: { ...f.per100g }, per100g: true, barcode };
}

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export interface FoodLookupClient {
  search(query: string, page: number, signal?: AbortSignal): Promise<SearchPage>;
  /** Null when USDA has no food for this barcode. */
  lookupUpc(upc: string, signal?: AbortSignal): Promise<FdcFood | null>;
}

const isAbort = (e: unknown) => (e as { name?: string } | null)?.name === 'AbortError';

/** The client for the relay contract above. `isOnline` tells a network failure apart from a relay problem. */
export function createRelayClient(baseUrl: string, fetchImpl: FetchLike, isOnline: () => boolean = () => true): FoodLookupClient {
  const base = baseUrl.replace(/\/+$/, '');
  const getJson = async (path: string, signal?: AbortSignal): Promise<{ status: number; body: unknown }> => {
    if (!isOnline()) throw new LookupError('offline');
    let res: Response;
    try {
      res = await fetchImpl(`${base}${path}`, { method: 'GET', headers: { Accept: 'application/json' }, credentials: 'omit', signal });
    } catch (e) {
      if (isAbort(e)) throw e;
      throw new LookupError(isOnline() ? 'unavailable' : 'offline');
    }
    let body: unknown = null;
    try {
      body = await res.json();
    } catch (e) {
      if (isAbort(e)) throw e;
    }
    return { status: res.status, body };
  };
  const fail = (status: number): never => {
    if (status === 429) throw new LookupError('busy');
    if (status === 400) throw new LookupError('invalid');
    throw new LookupError('unavailable', `Relay answered ${status}`);
  };
  return {
    async search(query, page, signal) {
      const q = cleanQuery(query);
      if (!q || q.length > QUERY_MAX) throw new LookupError('invalid');
      const p = Math.min(PAGE_MAX, Math.max(1, Math.floor(page) || 1));
      const { status, body } = await getJson(`/usda/search?q=${encodeURIComponent(q)}&page=${p}`, signal);
      if (status !== 200) fail(status);
      return cleanSearchPage(body, p);
    },
    async lookupUpc(upc, signal) {
      const code = cleanUpc(upc);
      if (!code) throw new LookupError('invalid');
      const { status, body } = await getJson(`/usda/upc/${code}`, signal);
      if (status === 404) return null;
      if (status !== 200) fail(status);
      const food = body && typeof body === 'object' ? cleanFdcFood((body as Record<string, unknown>).food) : null;
      return food;
    },
  };
}
