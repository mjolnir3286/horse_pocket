import assert from 'node:assert/strict';
import test from 'node:test';
import { brandOf, capName, NAME_MAX, cleanFdcFood, cleanUpc, createRelayClient, expandUpcE, LookupError, readableName, savedName, toFoodFields, upcKey, type FetchLike } from './foodSearch.ts';
import { createMockRelayFetch, mockFoods } from './foodSearchMock.ts';
import { scaleNutrients } from './nutrition.ts';

const BASE = 'https://relay.example';

/** A fetch that records URLs and answers with a fixed status and body. */
function fakeFetch(status: number, body: unknown) {
  const urls: string[] = [];
  const inits: (RequestInit | undefined)[] = [];
  const f: FetchLike = async (url, init) => {
    urls.push(url);
    inits.push(init);
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  };
  return { f, urls, inits };
}

const contractFood = {
  fdcId: 111111,
  description: 'OAT CEREAL',
  brandOwner: 'Example Foods Inc.',
  brandName: 'EXAMPLE',
  gtinUpc: '012345678905',
  dataType: 'Branded',
  servingSize: 40,
  servingSizeUnit: 'g',
  householdServingFullText: '1 cup',
  servingGrams: 40,
  per100g: { calories: 375, fat: 5, satFat: 1, cholesterol: 0, sodium: 400, carbs: 70, fiber: 8, sugar: 12.5, protein: 10 },
  perServing: { calories: 150, fat: 2, satFat: 0.4, cholesterol: 0, sodium: 160, carbs: 28, fiber: 3.2, sugar: 5, protein: 4 },
};

test('cleanUpc accepts 8-14 digits only, ignoring spaces and hyphens', () => {
  assert.equal(cleanUpc('0 12345-67890 5'), '012345678905');
  assert.equal(cleanUpc('12345678'), '12345678');
  assert.equal(cleanUpc('12345678901234'), '12345678901234');
  assert.equal(cleanUpc('1234567'), null);
  assert.equal(cleanUpc('123456789012345'), null);
  assert.equal(cleanUpc('01234567890a'), null);
  assert.equal(cleanUpc(''), null);
});

test('expandUpcE writes UPC-E out as UPC-A', () => {
  assert.equal(expandUpcE('04252614'), '042100005264');
  assert.equal(expandUpcE('01234505'), '012000003455');
  assert.equal(expandUpcE('01234531'), '012300000451');
  assert.equal(expandUpcE('01234541'), '012340000051');
  assert.equal(expandUpcE('11234565'), '112345000065');
  assert.equal(expandUpcE('21234565'), null, 'number system must be 0 or 1');
  assert.equal(expandUpcE('0123456'), null);
});

test('upcKey ignores leading zeros, like the relay', () => {
  assert.equal(upcKey('012345678905'), upcKey('12345678905'));
  assert.equal(upcKey('0000'), '0');
});

test('cleanFdcFood keeps the contract fields and drops anything else', () => {
  const f = cleanFdcFood({ ...contractFood, extra: 'x', per100g: { ...contractFood.per100g, bogus: 1, fiber: -1 } });
  assert.ok(f);
  assert.equal(f.fdcId, 111111);
  assert.equal('extra' in f, false);
  assert.equal(f.per100g.fiber, null, 'negative is unknown');
  assert.equal('bogus' in f.per100g, false);
  assert.deepEqual(f.perServing, contractFood.perServing);
  assert.equal(cleanFdcFood({ description: 'x' }), null, 'needs an id');
  assert.equal(cleanFdcFood({ fdcId: 1, description: '  ' }), null, 'needs a name');
  assert.equal(cleanFdcFood(null), null);
});

test('a perServing without servingGrams is not trusted', () => {
  const f = cleanFdcFood({ ...contractFood, servingGrams: null });
  assert.ok(f);
  assert.equal(f.perServing, null);
  assert.equal(f.servingGrams, null);
});

test('toFoodFields uses perServing and the household serving when the serving is in grams', () => {
  const fields = toFoodFields(cleanFdcFood(contractFood)!);
  assert.equal(fields.name, 'Oat cereal');
  assert.equal(fields.servingSize, '1 cup');
  assert.equal(fields.servingGrams, 40);
  assert.equal(fields.per.calories, 150);
  assert.equal(fields.per100g, false);
  // Scaling to grams eaten uses the serving weight: 100 g is 2.5 servings.
  assert.equal(scaleNutrients(fields.per, 100 / fields.servingGrams!).calories, 375);
});

test('toFoodFields falls back to per 100 g when perServing is null (ml drinks, generic foods)', () => {
  const drink = cleanFdcFood({ ...contractFood, servingSizeUnit: 'ml', servingSize: 240, servingGrams: null, perServing: null })!;
  const fields = toFoodFields(drink);
  assert.equal(fields.per100g, true);
  assert.equal(fields.servingSize, '100 g');
  assert.equal(fields.servingGrams, 100);
  assert.equal(fields.per.calories, 375);

  const generic = cleanFdcFood({ fdcId: 2, description: 'Broccoli, raw', dataType: 'SR Legacy', per100g: { calories: 34 }, perServing: null })!;
  const g = toFoodFields(generic);
  assert.equal(g.per100g, true);
  assert.equal(g.per.calories, 34);
  assert.equal(g.per.fat, null, 'unknown stays unknown');
});

test('toFoodFields uses servingSize and unit when there is no household text', () => {
  const f = toFoodFields(cleanFdcFood({ ...contractFood, householdServingFullText: null, servingSizeUnit: 'GRM' })!);
  assert.equal(f.servingSize, '40 grm');
});

test('readableName and brandOf tame all-caps USDA names', () => {
  assert.equal(readableName('OAT CEREAL'), 'Oat cereal');
  assert.equal(readableName('Chicken, roasted'), 'Chicken, roasted');
  assert.equal(brandOf(cleanFdcFood(contractFood)!), 'Example');
  assert.equal(brandOf(cleanFdcFood({ ...contractFood, brandName: null })!), 'Example Foods Inc.');
  assert.equal(brandOf(cleanFdcFood({ fdcId: 2, description: 'x' })!), '');
});

test('savedName is the description with no brand in front (#207)', () => {
  assert.equal(savedName(cleanFdcFood(contractFood)!), 'Oat cereal');
  assert.equal(savedName(cleanFdcFood({ ...contractFood, brandName: null })!), 'Oat cereal');
  assert.equal(savedName(cleanFdcFood({ ...contractFood, brandName: null, brandOwner: null })!), 'Oat cereal');
  assert.equal(toFoodFields(cleanFdcFood(contractFood)!).name, 'Oat cereal');
  const smucker = { ...contractFood, description: 'PEANUT BUTTER, CREAMY', brandName: null, brandOwner: 'The J.M. Smucker Company' };
  assert.equal(savedName(cleanFdcFood(smucker)!), 'Peanut butter, creamy');
  const own = (description: string) => savedName(cleanFdcFood({ ...contractFood, description })!);
  assert.equal(own("EXAMPLE'S OAT CEREAL"), "Example's oat cereal", 'a description that starts with the brand is left alone');
  assert.equal(own('Chicken, broiler, breast, meat only, roasted'), 'Chicken, broiler, breast, meat only, roasted');
});

test('a trailing package tail is stripped, and only at the very end (#207)', () => {
  const name = (description: string) => savedName(cleanFdcFood({ ...contractFood, description })!);
  assert.equal(name('Tostitos Bite Size Tortilla Chips 13 Ounce Plastic Bag'), 'Tostitos Bite Size Tortilla Chips');
  assert.equal(name('Cola 12 fl oz Bottle'), 'Cola');
  assert.equal(name('CHEERIOS CEREAL 18 ONZ'), 'Cheerios cereal');
  assert.equal(name('Sparkling water, 24 Pack'), 'Sparkling water');
  assert.equal(name('Orange juice - 64 FL. OZ.'), 'Orange juice');
  assert.equal(name('Soda (12 Cans)'), 'Soda');
  assert.equal(name('Rice 2 lb bag'), 'Rice');
  assert.equal(name('Pasta sauce 24-oz jar'), 'Pasta sauce');
  assert.equal(name('Milk 1 gallon jug'), 'Milk');
  assert.equal(name('Snack mix 6 ct 12 oz box'), 'Snack mix');
  // Not at the very end, or not a size: kept.
  assert.equal(name('Chocolate chip cookies 12 oz in a tin'), 'Chocolate chip cookies 12 oz in a tin');
  assert.equal(name('12 Grain Bread'), '12 Grain Bread');
  assert.equal(name('100 Calorie Pack'), '100 Calorie Pack');
  assert.equal(name('Vitamin B12 tablets'), 'Vitamin B12 tablets');
  assert.equal(name('Seven Up 7 Up'), 'Seven Up 7 Up');
  assert.equal(name('Pepsi 2 Liter'), 'Pepsi');
  // Never empties the name.
  assert.equal(name('13 Ounce Plastic Bag'), '13 Ounce Plastic Bag');
});

test('a long name is cut at a word boundary, about 60 characters (#207)', () => {
  const long = 'Creamy natural peanut butter spread with sea salt and honey, no stir, family size jar';
  const name = savedName(cleanFdcFood({ ...contractFood, description: long })!);
  assert.equal(name, 'Creamy natural peanut butter spread with sea salt and honey');
  assert.ok(name.length <= NAME_MAX);
  assert.equal(capName('Short name'), 'Short name');
  assert.equal(capName('a'.repeat(70)), 'a'.repeat(60), 'one very long word is cut as is');
  assert.equal(capName(`${'a'.repeat(58)}, bbbb`), 'a'.repeat(58), 'no trailing comma');
  assert.equal(capName(`${'word '.repeat(12)}end`).length <= NAME_MAX, true);
  assert.equal(savedName(cleanFdcFood({ ...contractFood, description: `${long} 13 Ounce Plastic Bag` })!), name, 'strip, then cut');
});

test('packageWeight is read, trimmed and capped, and stays out of the name (#208)', () => {
  assert.equal(cleanFdcFood({ ...contractFood, packageWeight: ' 18 ONZ ' })!.packageWeight, '18 ONZ');
  assert.equal(cleanFdcFood(contractFood)!.packageWeight, null, 'older relay answers have none');
  assert.equal(cleanFdcFood({ ...contractFood, packageWeight: '   ' })!.packageWeight, null);
  assert.equal(cleanFdcFood({ ...contractFood, packageWeight: 42 })!.packageWeight, null);
  assert.equal(cleanFdcFood({ ...contractFood, packageWeight: 'x'.repeat(200) })!.packageWeight?.length, 60);
  assert.equal(cleanFdcFood({ ...contractFood, packageWeight: 'a\u0000b\nc' })!.packageWeight, 'a b c');
  assert.equal(savedName(cleanFdcFood({ ...contractFood, packageWeight: '18 ONZ' })!), 'Oat cereal');
});

test('search calls /usda/search with q and page, GET, no credentials', async () => {
  const { f, urls, inits } = fakeFetch(200, { totalHits: 51, page: 2, pageSize: 25, totalPages: 3, foods: [contractFood, { bad: true }] });
  const client = createRelayClient(`${BASE}/`, f);
  const res = await client.search('  greek   yogurt & honey ', 2);
  assert.equal(urls[0], `${BASE}/usda/search?q=greek%20yogurt%20%26%20honey&page=2`);
  assert.equal(inits[0]?.method, 'GET');
  assert.equal(inits[0]?.credentials, 'omit');
  assert.equal(res.foods.length, 1, 'bad rows are dropped');
  assert.equal(res.page, 2);
  assert.equal(res.totalPages, 3);
});

test('search refuses empty or too long text without calling the relay', async () => {
  const { f, urls } = fakeFetch(200, {});
  const client = createRelayClient(BASE, f);
  await assert.rejects(client.search('   ', 1), (e) => e instanceof LookupError && e.problem === 'invalid');
  await assert.rejects(client.search('x'.repeat(101), 1), (e) => e instanceof LookupError && e.problem === 'invalid');
  assert.equal(urls.length, 0);
});

test('barcode lookup validates 8-14 digits before calling, and maps 404 to no match', async () => {
  const miss = fakeFetch(404, { error: 'Not found' });
  const client = createRelayClient(BASE, miss.f);
  await assert.rejects(client.lookupUpc('1234567'), (e) => e instanceof LookupError && e.problem === 'invalid');
  await assert.rejects(client.lookupUpc('abc'), (e) => e instanceof LookupError && e.problem === 'invalid');
  assert.equal(miss.urls.length, 0);
  assert.equal(await client.lookupUpc('0123-4567-8905'), null);
  assert.equal(miss.urls[0], `${BASE}/usda/upc/012345678905`);

  const hit = fakeFetch(200, { food: contractFood });
  const food = await createRelayClient(BASE, hit.f).lookupUpc('012345678905');
  assert.equal(food?.fdcId, 111111);
});

test('relay errors become plain problems', async () => {
  const cases: [number, string][] = [[429, 'busy'], [400, 'invalid'], [502, 'unavailable'], [503, 'unavailable'], [403, 'unavailable'], [404, 'unavailable']];
  for (const [status, problem] of cases) {
    const client = createRelayClient(BASE, fakeFetch(status, { error: 'x' }).f);
    await assert.rejects(client.search('apple', 1), (e) => e instanceof LookupError && e.problem === problem, `search ${status}`);
  }
  await assert.rejects(createRelayClient(BASE, fakeFetch(429, {}).f).lookupUpc('12345678'), (e) => e instanceof LookupError && e.problem === 'busy');
});

test('offline and network failures', async () => {
  const { f, urls } = fakeFetch(200, {});
  await assert.rejects(createRelayClient(BASE, f, () => false).search('apple', 1), (e) => e instanceof LookupError && e.problem === 'offline');
  assert.equal(urls.length, 0);
  const broken: FetchLike = async () => {
    throw new TypeError('Failed to fetch');
  };
  await assert.rejects(createRelayClient(BASE, broken).search('apple', 1), (e) => e instanceof LookupError && e.problem === 'unavailable');
  const aborted: FetchLike = async () => {
    throw new DOMException('Aborted', 'AbortError');
  };
  await assert.rejects(createRelayClient(BASE, aborted).search('apple', 1), (e) => (e as Error).name === 'AbortError');
});

test('the mock relay follows the contract, so the real client reads it', async () => {
  const client = createRelayClient(BASE, createMockRelayFetch(0));
  const res = await client.search('broccoli', 1);
  assert.equal(res.foods.length, 1);
  assert.equal(res.foods[0].perServing, null, 'generic foods only have per100g');
  assert.equal((await client.lookupUpc('12345678905'))?.fdcId, 900101, 'leading zeros do not matter');
  assert.equal(await client.lookupUpc('99999999'), null);
  const juice = (await client.search('orange juice', 1)).foods[0];
  assert.equal(juice.perServing, null, 'ml is not treated as g');
  await assert.rejects(client.search('busy', 1), (e) => e instanceof LookupError && e.problem === 'busy');
  await assert.rejects(client.search('broken', 1), (e) => e instanceof LookupError && e.problem === 'unavailable');
  for (const f of mockFoods()) assert.ok(cleanFdcFood(f), f.description);
});
