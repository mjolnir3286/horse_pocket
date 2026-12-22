/**
 * Stable's achievements and the pure rules for when each one is earned. Each is a one-time unlock,
 * earned only by an action the person takes. Nothing is awarded on load or when a backup is imported.
 *
 * Pure TypeScript with no React or `@hp/shared` runtime imports, so `node --test` can run it. The app
 * passes the ids this returns to the shared engine's `earn(id)`, which ignores repeats.
 */
import type { AchievementDef } from '@hp/shared';

export const STABLE_ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'first-in-the-stable', name: 'First in the Stable', hint: 'Added your first person.' },
  { id: 'full-barn', name: 'Full Barn', hint: 'Added 10 people.' },
  { id: 'tied-together', name: 'Tied Together', hint: 'Linked two people.' },
  { id: 'rounded-up', name: 'Rounded Up', hint: 'Imported contacts.' },
  { id: 'checking-in', name: 'Checking In', hint: 'Logged a check-in.' },
  { id: 'jotted-down', name: 'Jotted Down', hint: 'Wrote a note.' },
  { id: 'thoughtful', name: 'Thoughtful', hint: 'Saved a custom date.' },
  { id: 'heads-up', name: 'Heads Up', hint: 'Turned on notifications.' },
];

export type StableAchievementEvent =
  | { type: 'person-added'; total: number }
  | { type: 'linked' }
  | { type: 'imported'; count: number; total: number }
  | { type: 'checked-in' }
  | { type: 'note-added' }
  | { type: 'custom-date' }
  | { type: 'notifications'; permission: string };

export function achievementsFor(event: StableAchievementEvent): string[] {
  switch (event.type) {
    case 'person-added':
      return event.total >= 10 ? ['first-in-the-stable', 'full-barn'] : ['first-in-the-stable'];
    case 'linked':
      return ['tied-together'];
    case 'imported': {
      if (event.count <= 0) return [];
      const ids = ['rounded-up', 'first-in-the-stable'];
      if (event.total >= 10) ids.push('full-barn');
      return ids;
    }
    case 'checked-in':
      return ['checking-in'];
    case 'note-added':
      return ['jotted-down'];
    case 'custom-date':
      return ['thoughtful'];
    case 'notifications':
      return event.permission === 'granted' ? ['heads-up'] : [];
  }
}
