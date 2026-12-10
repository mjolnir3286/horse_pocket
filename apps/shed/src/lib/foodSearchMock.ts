/**
 * A stand-in for the relay's /usda routes, for local dev and tests only (the live routes wait on
 * Kale's deploy approval, and the relay asks us not to call it to test). It answers in the relay's
 * exact shape, including its errors, so the real client code runs unchanged. The foods are made-up
 * samples with rounded, typical values, not USDA records.
 */
import { emptyNutrients, type Nutrients } from './nutrition.ts';
import type { FetchLike } from './foodSearch.ts';

const n = (calories: number, fat: number, satFat: number, cholesterol: number, sodium: number, carbs: number, fiber: number, sugar: number, protein: number): Nutrients => ({
  calories, fat, satFat, cholesterol, sodium, carbs, fiber, sugar, protein,
});

const scale = (per: Nutrients, grams: number): Nutrients => {
  const out = emptyNutrients();
  for (const k of Object.keys(per) as (keyof Nutrients)[]) {
    const v = per[k];
    out[k] = v == null ? null : k === 'calories' || k === 'sodium' || k === 'cholesterol' ? Math.round((v * grams) / 100) : Math.round((v * grams) / 10) / 10;
  }
  return out;
};

const generic = (fdcId: number, description: string, per100g: Nutrients) => ({
  fdcId, description, dataType: 'SR Legacy', brandOwner: null, brandName: null, gtinUpc: null,
  servingSize: null, servingSizeUnit: null, householdServingFullText: null, servingGrams: null, per100g, perServing: null,
});

const branded = (fdcId: number, description: string, brandName: string, gtinUpc: string, grams: number, unit: string, household: string, per100g: Nutrients, packageWeight?: string) => {
  const inGrams = unit === 'g';
  return {
    fdcId, description, dataType: 'Branded', brandOwner: 'Sample Foods Co.', brandName, gtinUpc,
    servingSize: grams, servingSizeUnit: unit, householdServingFullText: household,
    servingGrams: inGrams ? grams : null, per100g, perServing: inGrams ? scale(per100g, grams) : null,
    ...(packageWeight ? { packageWeight } : {}),
  };
};

/** Built on first use, so production bundles leave the samples out. */
export const mockFoods = () => [
  generic(900001, 'Chicken, broiler, breast, meat only, roasted', n(165, 3.6, 1, 85, 74, 0, 0, 0, 31)),
  generic(900002, 'Broccoli, raw', n(34, 0.4, 0, 0, 33, 6.6, 2.6, 1.7, 2.8)),
  generic(900003, 'Potatoes, baked, flesh and skin', n(93, 0.1, 0, 0, 10, 21, 2.2, 1.2, 2.5)),
  generic(900004, 'Asparagus, cooked, boiled, drained', n(22, 0.2, 0, 0, 14, 4.1, 2, 1.3, 2.4)),
  generic(900005, 'Beans, snap, green, raw', n(31, 0.2, 0, 0, 6, 7, 2.7, 3.3, 1.8)),
  generic(900006, 'Pork, fresh, loin, tenderloin, roasted', n(143, 3.5, 1.2, 73, 57, 0, 0, 0, 26)),
  branded(900101, 'OAT CEREAL', 'SAMPLE', '012345678905', 40, 'g', '1 cup', n(375, 5, 1, 0, 400, 70, 8, 12.5, 10), '18 ONZ'),
  branded(900102, 'GREEK YOGURT, PLAIN', 'SAMPLE', '0041234567890', 170, 'g', '1 container', n(59, 0.4, 0.1, 5, 36, 3.6, 0, 3.2, 10)),
  branded(900103, 'ORANGE JUICE', 'SAMPLE', '00012000001291', 240, 'ml', '1 cup', n(45, 0, 0, 0, 0, 10.4, 0.2, 8.3, 0.7)),
  branded(900104, 'GRANOLA BAR, CHOCOLATE CHIP', 'SAMPLE', '01234565', 24, 'g', '1 bar', n(417, 12.5, 4.2, 0, 292, 70.8, 4.2, 29.2, 8.3)),
];

const PAGE_SIZE = 25;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'X-Relay-Cache': 'MISS' } });

const wait = (ms: number, signal?: AbortSignal | null) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new DOMException('Aborted', 'AbortError'));
    }, { once: true });
  });

/** A fetch that answers like the relay's /usda routes. Searching "busy" or "broken" returns 429 or 502, to try the error messages. */
export function createMockRelayFetch(delayMs = 250): FetchLike {
  const MOCK_FOODS = mockFoods();
  return async (url, init) => {
    await wait(delayMs, init?.signal);
    const u = new URL(url, 'https://relay.invalid');
    if ((init?.method ?? 'GET') !== 'GET') return json(405, { error: 'Method not allowed' });
    if (u.pathname === '/usda/search') {
      const q = (u.searchParams.get('q') ?? '').trim();
      const pageText = u.searchParams.get('page') ?? '1';
      const page = Number(pageText);
      if (!q || q.length > 100) return json(400, { error: 'Invalid search text' });
      if (!/^\d+$/.test(pageText) || page < 1 || page > 20) return json(400, { error: 'Invalid page' });
      if (q.toLowerCase() === 'busy') return json(429, { error: 'Too many requests' });
      if (q.toLowerCase() === 'broken') return json(502, { error: 'Upstream error' });
      // Paging test: "pages" has 2 pages, and "brokenmore" fails on page 2.
      if (q.toLowerCase() === 'pages' || q.toLowerCase() === 'brokenmore') {
        if (q.toLowerCase() === 'brokenmore' && page === 2) return json(429, { error: 'Too many requests' });
        const foods = Array.from({ length: 3 }, (_, i) => generic(910000 + page * 10 + i, `Sample food ${(page - 1) * 3 + i + 1}`, n(100, 1, 0, 0, 10, 20, 2, 1, 3)));
        return json(200, { totalHits: 6, page, pageSize: 3, totalPages: 2, foods });
      }
      const words = q.toLowerCase().split(/\s+/);
      const matches = MOCK_FOODS.filter((f) => {
        const hay = `${f.description} ${f.brandName ?? ''}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      });
      const totalPages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
      return json(200, { totalHits: matches.length, page, pageSize: PAGE_SIZE, totalPages, foods: matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) });
    }
    const upc = /^\/usda\/upc\/(.*)$/.exec(u.pathname);
    if (upc) {
      if (!/^\d{8,14}$/.test(upc[1])) return json(400, { error: 'Invalid barcode' });
      const want = upc[1].replace(/^0+/, '');
      const food = MOCK_FOODS.find((f) => f.gtinUpc && f.gtinUpc.replace(/^0+/, '') === want);
      return food ? json(200, { food }) : json(404, { error: 'Not found' });
    }
    return json(404, { error: 'Not found' });
  };
}
