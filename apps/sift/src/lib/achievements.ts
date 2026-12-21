/**
 * Sift's achievements and the pure rules for when each is earned. One-time unlocks from actions only;
 * nothing is awarded on load or import. Pure TypeScript, so `node --test` can run it.
 */
import type { AchievementDef } from '@hp/shared';

export const SIFT_ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'first-chapter', name: 'Chapter and Verse', hint: 'Finished a chapter.' },
  { id: 'first-book', name: 'Cover to Cover', hint: 'Finished a book.' },
  { id: 'bookmark', name: 'Dog-Eared', hint: 'Saved a bookmark.' },
  { id: 'highlight', name: 'Marked Up', hint: 'Highlighted a verse.' },
  { id: 'note', name: 'In the Margins', hint: 'Added a note.' },
  { id: 'search', name: 'Seek and Find', hint: 'Searched the Bible.' },
  { id: 'timeline', name: 'Time Traveler', hint: 'Explored the timeline.' },
  { id: 'lineage', name: 'Begat', hint: 'Traced a lineage.' },
  { id: 'daily', name: 'Daily Bread', hint: "Opened the day's verse." },
];

export type SiftAchievementEvent =
  | { type: 'chapter-read'; bookDone: boolean }
  | { type: 'bookmark' }
  | { type: 'highlight' }
  | { type: 'note' }
  | { type: 'search'; query: string }
  | { type: 'timeline-event' }
  | { type: 'lineage-figure' }
  | { type: 'daily-open' };

/** The achievement ids an action earns. Repeats are fine: the shared engine awards each id once. */
export function achievementsFor(event: SiftAchievementEvent): string[] {
  switch (event.type) {
    case 'chapter-read':
      return event.bookDone ? ['first-chapter', 'first-book'] : ['first-chapter'];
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
    case 'lineage-figure':
      return ['lineage'];
    case 'daily-open':
      return ['daily'];
  }
}
