import { createRelayClient, type FoodLookupClient } from '../lib/foodSearch';
import { createMockRelayFetch } from '../lib/foodSearchMock';
import { clearCachedUpcMiss, dropLegacyFoodCache, withDeviceCache, FOOD_CACHE_KEY } from '../lib/foodCache';

/**
 * The Horse Pocket relay that holds the USDA key (#40, relay PR #185). This origin is also in
 * connect-src in vite.config.ts; change both together.
 */
export const FOOD_RELAY_URL = 'https://relay.horsepocket.com';

/**
 * Local dev (`npm run dev`) and builds made with VITE_FOOD_SEARCH=mock use made-up sample foods
 * instead of the relay, so testing never calls the live relay. Production builds use the relay.
 */
export const FOOD_SEARCH_MOCK = import.meta.env.DEV || import.meta.env.VITE_FOOD_SEARCH === 'mock';

const deviceStore = (): Storage | undefined => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
};


// The cache moved to v2, so the published version's v1 entries are deleted once here.
dropLegacyFoodCache(deviceStore());

const CACHE_KEY = FOOD_SEARCH_MOCK ? `${FOOD_CACHE_KEY}_mock` : FOOD_CACHE_KEY;

export const foodLookup: FoodLookupClient = withDeviceCache(
  FOOD_SEARCH_MOCK
    ? createRelayClient(FOOD_RELAY_URL, createMockRelayFetch(), () => true)
    : createRelayClient(FOOD_RELAY_URL, (url, init) => fetch(url, init), () => navigator.onLine),
  deviceStore(),
  // The samples never share a cache with real results.
  CACHE_KEY
);

/** Forgets a cached barcode miss for a code, after a food with that barcode is saved. */
export const forgetCachedBarcodeMiss = (code: string): void => clearCachedUpcMiss(deviceStore(), code, CACHE_KEY);
