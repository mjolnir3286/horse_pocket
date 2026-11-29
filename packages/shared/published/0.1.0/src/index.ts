/**
 * Shared Horse Pocket helpers and UI.
 *
 * Scaffold started in #23 stage 1. Legal page helpers and the first-visit
 * notice are exported for the portal and the apps (#47).
 */
export const SHARED_PACKAGE = '@hp/shared';

export { SHARED_VERSION } from './version';

export {
  LEGAL_ACK_KEY,
  LEGAL_PAGES,
  LEGAL_PAGE_LABELS,
  acknowledgeLegalNotice,
  hasAcknowledgedLegalNotice,
  legalPageUrl,
  mountLegalNotice,
} from './legal';
export type { LegalPage, MountLegalNoticeOptions } from './legal';
