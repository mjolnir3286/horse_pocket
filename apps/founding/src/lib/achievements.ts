/**
 * Founding's achievements and the pure rules for when each is earned. One-time unlocks from actions only;
 * nothing is awarded on load or import. Pure TypeScript, so `node --test` can run it.
 */
import type { AchievementDef } from '@hp/shared';

export const FOUNDING_ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'first-section', name: 'First Draft', hint: 'Finished a section.' },
  { id: 'first-doc', name: 'Ratified', hint: 'Finished a document.' },
  { id: 'bookmark', name: 'Dog-Eared', hint: 'Added a bookmark.' },
  { id: 'highlight', name: 'Marked Up', hint: 'Highlighted a paragraph.' },
  { id: 'note', name: 'Amendment Proposed', hint: 'Added a note.' },
  { id: 'search', name: 'Point of Order', hint: 'Searched the library.' },
  { id: 'timeline', name: 'Course of Events', hint: 'Explored the timeline.' },
  { id: 'founder', name: 'Roll Call', hint: 'Met a founder.' },
  { id: 'daily', name: 'Good Morning, Publius', hint: "Opened the day's passage." },
];

export type FoundingAchievementEvent =
  | { type: 'section-read'; docDone: boolean }
  | { type: 'bookmark' }
  | { type: 'highlight' }
  | { type: 'note' }
  | { type: 'search'; query: string }
  | { type: 'timeline-event' }
  | { type: 'founder' }
  | { type: 'daily-open' };

/** The achievement ids an action earns. Repeats are fine: the shared engine awards each id once. */
export function achievementsFor(event: FoundingAchievementEvent): string[] {
  switch (event.type) {
    case 'section-read':
      return event.docDone ? ['first-section', 'first-doc'] : ['first-section'];
    case 'bookmark':
      return ['bookmark'];
    case 'highlight':
      return ['highlight'];
    case 'note':
      return ['note'];
    case 'search':
      return event.query.trim() !== '' ? ['search'] : [];
    case 'timeline-event':
      return ['timeline'];
    case 'founder':
      return ['founder'];
    case 'daily-open':
      return ['daily'];
  }
}
