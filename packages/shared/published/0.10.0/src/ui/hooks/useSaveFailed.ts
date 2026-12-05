import { useSyncExternalStore } from 'react';
import { hasSaveFailed, subscribeSaveStatus } from '../../core/saveStatus.ts';

/** True while the most recent `saveUserData` call failed. */
export function useSaveFailed(): boolean {
  return useSyncExternalStore(subscribeSaveStatus, hasSaveFailed, () => false);
}
