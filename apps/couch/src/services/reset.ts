import { createResetPlan } from '@hp/shared';
import { APP_ID, BASE_PATH } from '../config/site';

/** Settings Couch saved before the couch_ prefix and still uses. Other apps never use these names. */
const UNPREFIXED_COUCH_KEYS = ['horse_pocket_upcoming_platforms_v1', 'horse_pocket_upcoming_sort_v1', 'horse_pocket_welcome_dismissed_v1'];

/** Clears `couch_*` keys (including the legal notice acknowledgment), the keys above, the `couch_data` database, `couch-*` caches, and Couch's own service worker. */
export const COUCH_RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH, extraKeys: UNPREFIXED_COUCH_KEYS });
