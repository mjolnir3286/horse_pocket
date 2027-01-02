/**
 * Shared Horse Pocket code for the apps (not the portal).
 *
 * core/   plain TypeScript: storage, reset, URLs, legal notice state, backups
 * web/    browser helpers: downloads, service worker
 * ui/     React hooks and components
 */
export const SHARED_PACKAGE = '@hp/shared';

export { SHARED_VERSION } from './version.ts';
export * from './core/index.ts';
export * from './web/index.ts';
export * from './ui/index.ts';
