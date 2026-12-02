import { createResetPlan } from '@hp/shared';
import { APP_ID, BASE_PATH } from '../config/site';

/** Older Couch keys that predate the couch_ prefix. Other apps never use these names. */
const LEGACY_COUCH_KEYS = [
  'horse_pocket_upcoming_status_v1',
  'horse_pocket_upcoming_platforms_v1',
  'horse_pocket_upcoming_sort_v1',
  'horse_pocket_welcome_dismissed_v1',
  'horse_pocket_followed_leads_v1',
  'horse_pocket_premium_preview_v1',
  'horse_pocket_watchlist_v2',
];

/** Clears `couch_*` keys (including the legal notice acknowledgment), the legacy keys above, `couch-*` caches, and Couch's own service worker. */
export const COUCH_RESET_PLAN = createResetPlan({ appId: APP_ID, basePath: BASE_PATH, extraKeys: LEGACY_COUCH_KEYS });
