/**
 * Stall's achievements list (#327, approved 2026-12-19) and the pure rules for when each one is earned.
 * Each is a one-time unlock, earned only by an action the person takes after this version. Nothing is
 * awarded on load or when a backup is imported, so existing users start with nothing earned.
 *
 * Pure TypeScript with no React or `@hp/shared` runtime imports, so `node --test` can run it. The app
 * passes the ids this returns to the shared engine's `earn(id)`, which ignores repeats.
 */
import type { AchievementDef } from '@hp/shared';
import type { StallEvent } from './events.ts';

export const STALL_ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'on-the-docket', name: 'On the Docket', hint: 'You added an event.' },
  { id: 'like-clockwork', name: 'Like Clockwork', hint: 'You saved a repeating event.' },
  { id: 'all-day-long', name: 'All Day Long', hint: 'You saved an all-day event.' },
  { id: 'double-take', name: 'Double Take', hint: 'You copied an event.' },
  { id: 'pencil-it-in', name: 'Pencil It In', hint: 'You added an event to a calendar.' },
  { id: 'heads-up', name: 'Heads Up', hint: 'You turned on phone notifications.' },
  { id: 'track-down', name: 'Track Down', hint: 'You searched your events.' },
];

export type StallAchievementEvent =
  /** The event form was saved, with the form's mode and the event as saved. */
  | { type: 'form-saved'; mode: 'add' | 'edit' | 'copy'; event: Pick<StallEvent, 'repeat' | 'time'> }
  /** An event was added to Google Calendar, or shared or downloaded as an `.ics` file. */
  | { type: 'calendar' }
  /** The phone notification permission request came back with this result. */
  | { type: 'notifications'; permission: string }
  /** The event search text changed to this. */
  | { type: 'search'; query: string };

/** The achievement ids an action earns. Repeats are fine: the shared engine awards each id once. */
export function achievementsFor(event: StallAchievementEvent): string[] {
  switch (event.type) {
    case 'form-saved': {
      const ids: string[] = [];
      if (event.mode !== 'edit') ids.push('on-the-docket');
      if (event.mode === 'copy') ids.push('double-take');
      if (event.event.repeat !== null) ids.push('like-clockwork');
      if (event.event.time === '') ids.push('all-day-long');
      return ids;
    }
    case 'calendar':
      return ['pencil-it-in'];
    case 'notifications':
      return event.permission === 'granted' ? ['heads-up'] : [];
    case 'search':
      return event.query.trim() !== '' ? ['track-down'] : [];
  }
}
