/**
 * Legal page URLs and the per-app first-visit notice state.
 *
 * Each app shows its own notice and keeps its own acknowledgment under its own
 * prefix (`<appId>_legal_ack_v1`), so agreeing in one app never counts for another.
 * Because the key starts with the app prefix, Reset app data clears it (see
 * `createResetPlan`) and the notice shows again. The acknowledgment is never part of a backup.
 */

/** Bump when the Terms, Privacy Policy, or Data Collection text changes, so every app asks again. */
export const LEGAL_TERMS_VERSION = '2026-11-28';

export const LEGAL_PAGES = ['terms', 'privacy', 'data'] as const;
export type LegalPage = (typeof LEGAL_PAGES)[number];

export const LEGAL_PAGE_LABELS: Record<LegalPage, string> = {
  terms: 'Terms of Use',
  privacy: 'Privacy Policy',
  data: 'Data Collection',
};

const LEGAL_PAGE_SEGMENTS: Record<LegalPage, string> = {
  terms: 'terms/',
  privacy: 'privacy/',
  data: 'data/',
};

const DEFAULT_PORTAL_BASE = '/horse_pocket/';

/** URL of a legal page. `portalBase` is the site root, such as `/horse_pocket/` or `../`. */
export function legalPageUrl(page: LegalPage, portalBase = DEFAULT_PORTAL_BASE): string {
  const base = portalBase.endsWith('/') ? portalBase : `${portalBase}/`;
  return `${base}${LEGAL_PAGE_SEGMENTS[page]}`;
}

/** The localStorage key holding this app's acknowledgment. */
export function legalAckKey(appId: string): string {
  return `${appId}_legal_ack_v1`;
}

function defaultStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

/** True only if this app was acknowledged for the current terms version. */
export function hasAcknowledgedLegalNotice(
  appId: string,
  termsVersion: string = LEGAL_TERMS_VERSION,
  storage: Storage | undefined = defaultStorage()
): boolean {
  if (!storage) return false;
  try {
    const raw = storage.getItem(legalAckKey(appId));
    if (!raw) return false;
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null && (parsed as { version?: unknown }).version === termsVersion;
  } catch {
    return false;
  }
}

export function acknowledgeLegalNotice(
  appId: string,
  termsVersion: string = LEGAL_TERMS_VERSION,
  storage: Storage | undefined = defaultStorage(),
  now: Date = new Date()
): void {
  if (!storage) return;
  try {
    storage.setItem(legalAckKey(appId), JSON.stringify({ version: termsVersion, at: now.toISOString() }));
  } catch {
    // Private mode or blocked storage: the notice will simply show again next time.
  }
}
