import assert from 'node:assert/strict';
import test from 'node:test';
import { clearCachedUpcMiss, TTL, withDeviceCache, FOOD_CACHE_KEY } from './foodCache.ts';
import { barcodeCompareKey, barcodeFromField, fieldAfterMiss, findSavedFoodByBarcode, lookUpBarcode, scannedAfterLookup, startingBarcode } from './foodBarcode.ts';
import { cleanFdcFood, cleanUpc, expandUpcE, normalizeBarcode, toFoodFields, type FdcFood, type FoodLookupClient } from './foodSearch.ts';
import { readShedData } from './backup.ts';
import { cleanFood, type FoodItem } from './storage.ts';

const saved = (id: string, name: string, barcode: string | undefined, lastUsedAt: string, createdAt = '2026-01-01T00:00:00.000Z'): FoodItem => {
  const f = cleanFood({ id, name, servingSize: '1 can', per: { calories: 100 }, createdAt, lastUsedAt, barcode });
  assert.ok(f);
  return f;
};

const usdaFood = cleanFdcFood({ fdcId: 5, description: 'ENERGY DRINK', gtinUpc: '0044000032029', per100g: { calories: 45 }, perServing: null }) as FdcFood;

class MemStore {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

function countingClient(found: FdcFood | null) {
  const calls: string[] = [];
  const client: FoodLookupClient = {
    async search(_q, page) {
      return { foods: [], page, totalPages: 1, totalHits: 0 };
    },
    async lookupUpc(upc) {
      calls.push(upc);
      return found;
    },
  };
  return { client, calls };
}

test('a 13-digit code with a leading 0 becomes the 12-digit UPC-A; real EAN-13, EAN-8, and UPC-E stay', () => {
  assert.equal(normalizeBarcode('0044000032029'), '044000032029');
  assert.equal(normalizeBarcode('5000112637922'), '5000112637922');
  assert.equal(normalizeBarcode('96385074'), '96385074'); // EAN-8
  assert.equal(normalizeBarcode('01234565'), '01234565'); // UPC-E with a leading 0
  assert.equal(normalizeBarcode('012345678905'), '012345678905'); // UPC-A with its own leading 0
  assert.equal(normalizeBarcode('070847896180'), '070847896180');
  // The UPC-E a photo read is expanded first (readProductBarcode), and the 12 digits it gives stay as they are.
  assert.equal(normalizeBarcode(expandUpcE('01234565')!), '012345000065');
});

test('normalizing ignores spaces and hyphens, drops zeros only down to 12 digits, and rejects non-barcodes', () => {
  assert.equal(normalizeBarcode(' 0 044000-032029 '), '044000032029');
  assert.equal(normalizeBarcode('00044000032029'), '044000032029'); // GTIN-14 padded twice
  assert.equal(normalizeBarcode('00000000000000'), '000000000000');
  assert.equal(normalizeBarcode('01234567890128'), '1234567890128'); // 14 digits, one zero: down to 13
  assert.equal(normalizeBarcode('1234567'), null);
  assert.equal(normalizeBarcode('123456789012345'), null);
  assert.equal(normalizeBarcode('12345abc678'), null);
  assert.equal(normalizeBarcode(''), null);
  // Everything it accepts is something the relay accepts.
  for (const t of ['0044000032029', '5000112637922', '96385074']) assert.ok(cleanUpc(normalizeBarcode(t)!));
});

test('saved foods match on the normalized barcode, whichever way it was written', () => {
  const foods = [saved('a', 'Monster', '070847896180', '2026-12-01T00:00:00.000Z'), saved('b', 'No code', undefined, '2026-12-09T00:00:00.000Z')];
  assert.equal(findSavedFoodByBarcode(foods, '070847896180')?.id, 'a');
  assert.equal(findSavedFoodByBarcode(foods, '0070847896180')?.id, 'a', 'a 13-digit read of the same UPC-A');
  assert.equal(findSavedFoodByBarcode(foods, ' 0708-47896180')?.id, 'a');
  assert.equal(findSavedFoodByBarcode(foods, '070847896181'), null);
  assert.equal(findSavedFoodByBarcode(foods, 'abc'), null);
  assert.equal(findSavedFoodByBarcode([], '070847896180'), null);
});

test('with several saved foods on one barcode, the most recently used wins, then the most recently created', () => {
  const foods = [
    saved('old', 'Old', '044000032029', '2026-12-01T00:00:00.000Z'),
    saved('new', 'New', '0044000032029', '2026-12-08T00:00:00.000Z'),
    saved('mid', 'Mid', '044000032029', '2026-12-05T00:00:00.000Z'),
  ];
  assert.equal(findSavedFoodByBarcode(foods, '044000032029')?.id, 'new');
  const tie = [
    saved('x', 'X', '044000032029', '2026-12-08T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
    saved('y', 'Y', '044000032029', '2026-12-08T00:00:00.000Z', '2026-06-01T00:00:00.000Z'),
  ];
  assert.equal(findSavedFoodByBarcode(tie, '044000032029')?.id, 'y');
});

test('lookup order: a saved food answers first and the cache and relay are never asked', async () => {
  const store = new MemStore();
  const { client, calls } = countingClient(usdaFood);
  const cached = withDeviceCache(client, store);
  // USDA's answer is already in the cache, and the user has since saved their own food on that barcode.
  await cached.lookupUpc('044000032029');
  assert.deepEqual(calls, ['044000032029']);
  const foods = [saved('mine', 'My energy drink', '044000032029', '2026-12-09T00:00:00.000Z')];
  const out = await lookUpBarcode('0044000032029', foods, cached);
  assert.equal(out.source, 'saved');
  assert.equal(out.source === 'saved' && out.food.id, 'mine');
  assert.equal(calls.length, 1, 'no new request');
});

test('lookup order: with no saved match it asks USDA (through the cache) with the normalized code', async () => {
  const { client, calls } = countingClient(usdaFood);
  const out = await lookUpBarcode('0044000032029', [saved('a', 'Other', '070847896180', '2026-12-01T00:00:00.000Z')], client);
  assert.equal(out.source, 'usda');
  assert.deepEqual(calls, ['044000032029']);
  const none = await lookUpBarcode('070847896180', [], countingClient(null).client);
  assert.deepEqual(none, { source: 'none' });
  await assert.rejects(() => lookUpBarcode('123', [], client), RangeError);
});

test('errors from the lookup pass through', async () => {
  const failing: FoodLookupClient = {
    async search() {
      throw new Error('x');
    },
    async lookupUpc() {
      throw new Error('offline');
    },
  };
  await assert.rejects(() => lookUpBarcode('070847896180', [], failing), /offline/);
  // A saved match still works with no connection.
  const out = await lookUpBarcode('070847896180', [saved('a', 'Mine', '070847896180', '2026-12-01T00:00:00.000Z')], failing);
  assert.equal(out.source, 'saved');
});

test('a barcode miss is cached on the device for 1 hour, then expires', async () => {
  const store = new MemStore();
  let now = 1_000_000;
  let asked = 0;
  const client: FoodLookupClient = {
    async search(_q, page) {
      return { foods: [], page, totalPages: 1, totalHits: 0 };
    },
    async lookupUpc() {
      asked++;
      return null;
    },
  };
  const cached = withDeviceCache(client, store, FOOD_CACHE_KEY, () => now);
  assert.equal(TTL.upcMiss, 60 * 60 * 1000);
  assert.equal(await cached.lookupUpc('070847896180'), null);
  assert.equal(asked, 1);
  // Repeat scans of the same unknown code within the hour come from the device.
  now += 59 * 60 * 1000;
  assert.equal(await cached.lookupUpc('070847896180'), null);
  assert.equal(await cached.lookupUpc('0070847896180'), null, 'the same code written with an extra leading zero');
  assert.equal(asked, 1, 'no new request within the hour');
  // After an hour the miss is gone and USDA is asked again.
  now += 2 * 60 * 1000;
  assert.equal(await cached.lookupUpc('070847896180'), null);
  assert.equal(asked, 2);
});

test('a saved food beats a cached miss', async () => {
  const store = new MemStore();
  const { client, calls } = countingClient(null);
  const cached = withDeviceCache(client, store);
  assert.deepEqual(await lookUpBarcode('070847896180', [], cached), { source: 'none' });
  assert.equal(calls.length, 1);
  // The user then saves their own food on that barcode (a 13-digit read of it).
  const foods = [saved('mine', 'My energy drink', '0070847896180', '2026-12-09T00:00:00.000Z')];
  const out = await lookUpBarcode('070847896180', foods, cached);
  assert.equal(out.source, 'saved');
  assert.equal(calls.length, 1, 'the cached miss is never consulted');
});

test("saving a food with a barcode clears that code's cached miss, and leaves other entries", () => {
  const store = new MemStore();
  const now = Date.now();
  store.setItem(
    FOOD_CACHE_KEY,
    JSON.stringify({
      'u:70847896180': { e: now + 60_000, t: now, v: null },
      'u:12345': { e: now + 60_000, t: now, v: null },
      'u:99999999': { e: now + 60_000, t: now, v: { fdcId: 1 } },
    })
  );
  clearCachedUpcMiss(store, '0070847896180');
  const left = JSON.parse(store.getItem(FOOD_CACHE_KEY)!);
  assert.deepEqual(Object.keys(left).sort(), ['u:12345', 'u:99999999']);
  clearCachedUpcMiss(store, '99999999');
  assert.ok(JSON.parse(store.getItem(FOOD_CACHE_KEY)!)['u:99999999'], 'a cached found food is kept');
});

test('the cache key is v2, so 24-hour miss entries from the published v1 cache are never read', async () => {
  assert.equal(FOOD_CACHE_KEY, 'shed_food_cache_v2');
  const store = new MemStore();
  const now = 1_000_000;
  // An old v1 entry saying "not found", valid for another 23 hours.
  store.setItem('shed_food_cache_v1', JSON.stringify({ 'u:70847896180': { e: now + 23 * 60 * 60 * 1000, t: now, v: null } }));
  const { client, calls } = countingClient(usdaFood);
  const cached = withDeviceCache(client, store, FOOD_CACHE_KEY, () => now);
  assert.equal((await cached.lookupUpc('070847896180'))?.fdcId, 5);
  assert.equal(calls.length, 1);
});

test('the Barcode field starts with the scanned code, else the USDA entry code, normalized', () => {
  assert.equal(startingBarcode('070847896180', '0012000001291'), '070847896180', 'a scanned code wins');
  assert.equal(startingBarcode('0070847896180', '044000032029'), '070847896180');
  assert.equal(startingBarcode(null, '0044000032029'), '044000032029');
  assert.equal(startingBarcode('', '044000032029'), '044000032029');
  assert.equal(startingBarcode(null, ''), '');
  assert.equal(startingBarcode('bad', ''), '');
  assert.equal(toFoodFields(usdaFood).barcode, '044000032029');
  assert.equal(toFoodFields(cleanFdcFood({ fdcId: 9, description: 'Apple', per100g: {} }) as FdcFood).barcode, '');
});

test('the form field: empty means no barcode, digits are normalized, junk is refused', () => {
  assert.deepEqual(barcodeFromField(''), { ok: true, barcode: null });
  assert.deepEqual(barcodeFromField('   '), { ok: true, barcode: null });
  assert.deepEqual(barcodeFromField('0 044000 032029'), { ok: true, barcode: '044000032029' });
  assert.deepEqual(barcodeFromField('12345'), { ok: false });
});

test('a saved food keeps its barcode through a backup, and older backups without one still import', () => {
  const foods = [saved('a', 'Monster', '0070847896180', '2026-12-01T00:00:00.000Z'), saved('b', 'Plain', undefined, '2026-12-01T00:00:00.000Z')];
  assert.equal(foods[0].barcode, '070847896180');
  assert.equal('barcode' in foods[1], false);
  // What export writes (JSON), and what import reads back.
  const roundTrip = readShedData(JSON.parse(JSON.stringify({ foods })));
  assert.ok(roundTrip);
  assert.deepEqual(roundTrip.foods.map((f) => f.barcode), ['070847896180', undefined]);
  assert.deepEqual(roundTrip.foods[0], foods[0]);
  // An older backup has no barcode field at all.
  const older = readShedData({ foods: [{ id: 'z', name: 'Old food', servingSize: '1', per: { calories: 50 } }] });
  assert.equal(older?.foods.length, 1);
  assert.equal(older?.foods[0].barcode, undefined);
  // A bad barcode in a backup is dropped, not trusted.
  const bad = readShedData({ foods: [{ id: 'q', name: 'Bad', per: { calories: 1 }, barcode: '<script>' }] });
  assert.equal(bad?.foods[0].barcode, undefined);
});

test('a food saved with an 11-digit code matches a 12-digit scan, and the other way round (all leading zeros ignored)', () => {
  assert.equal(barcodeCompareKey('12345678905'), '12345678905');
  assert.equal(barcodeCompareKey('012345678905'), '12345678905');
  assert.equal(barcodeCompareKey('0012345678905'), '12345678905');
  const savedEleven = [saved('e', 'Saved without its zero', '12345678905', '2026-12-01T00:00:00.000Z')];
  assert.equal(findSavedFoodByBarcode(savedEleven, '012345678905')?.id, 'e');
  assert.equal(findSavedFoodByBarcode(savedEleven, '0012345678905')?.id, 'e');
  const savedTwelve = [saved('t', 'Saved with its zero', '012345678905', '2026-12-01T00:00:00.000Z')];
  assert.equal(findSavedFoodByBarcode(savedTwelve, '12345678905')?.id, 't');
  assert.equal(findSavedFoodByBarcode(savedTwelve, '012345678906'), null);
  assert.equal(barcodeCompareKey('abc'), null);
});

test('scan found, then pick an unrelated food: no barcode is attached', () => {
  // Look up 012345678905, which USDA finds. The code is not remembered.
  let remembered = scannedAfterLookup('012345678905', 'start');
  remembered = scannedAfterLookup('012345678905', 'usda');
  assert.equal(remembered, null);
  // Name search "broccoli", pick it: the USDA entry has no barcode, so the field stays empty.
  assert.equal(startingBarcode(remembered, ''), '');
  // Same when the lookup found a saved food.
  remembered = scannedAfterLookup('012345678905', 'saved');
  assert.equal(startingBarcode(remembered, ''), '');
  // A new lookup also forgets an earlier miss until it misses again.
  remembered = scannedAfterLookup('070847896180', 'miss');
  assert.equal(scannedAfterLookup('012345678905', 'start'), null);
  // A failed lookup does not remember a code either.
  assert.equal(scannedAfterLookup('012345678905', 'error'), null);
});

test('scan missed, then pick a result from a name search: the scanned code wins', () => {
  const remembered = scannedAfterLookup('070847896180', 'miss');
  assert.equal(startingBarcode(remembered, '012000001291'), '070847896180');
});

test('a miss does not overwrite the Barcode field of a saved food that is open for editing', () => {
  assert.equal(fieldAfterMiss('012345678905', 'food-1', '070847896180'), '012345678905');
  assert.equal(fieldAfterMiss('', 'food-1', '070847896180'), '070847896180', 'an open saved food with no barcode gets the code');
  assert.equal(fieldAfterMiss('012345678905', null, '070847896180'), '070847896180', 'no saved food open: the code is filled in');
  assert.equal(fieldAfterMiss('', null, '070847896180'), '070847896180');
});
