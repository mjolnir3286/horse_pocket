import { useSyncExternalStore } from 'react';
import type { Achievements, AchievementsState } from '../../core/achievements.ts';

/** The engine's current state. Re-renders when something is earned or a setting changes. */
export function useAchievements(achievements: Achievements): AchievementsState {
  return useSyncExternalStore(achievements.subscribe, achievements.getState, achievements.getState);
}
