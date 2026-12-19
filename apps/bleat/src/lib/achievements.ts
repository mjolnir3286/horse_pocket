/**
 * Bleat's achievements list (#327, approved 2026-12-19) and the pure rules for when each one is earned.
 * Each is a one-time unlock, earned only by an action the person takes after this version. Nothing is
 * awarded on load or when a backup is imported, so existing users start with nothing earned.
 *
 * Pure TypeScript with no React or `@hp/shared` runtime imports, so `node --test` can run it. The app
 * passes the ids this returns to the shared engine's `earn(id)`, which ignores repeats.
 */
import type { AchievementDef } from '@hp/shared';

export const BLEAT_ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'jotted-down', name: 'Jotted Down', hint: 'You saved a typed note.' },
  { id: 'first-words', name: 'First Words', hint: 'You made a voice note with the mic.' },
  { id: 'keep-talking', name: 'Keep Talking', hint: 'You dictated into an existing note.' },
  { id: 'tape-deck', name: 'Tape Deck', hint: 'You imported and transcribed a recording.' },
  { id: 'tagged', name: 'Tagged', hint: 'You added a tag to a note.' },
  { id: 'tag-manager', name: 'Tag Manager', hint: 'You created or edited a tag in Edit tags.' },
  { id: 'word-search', name: 'Word Search', hint: 'You searched your notes.' },
  { id: 'narrowed-down', name: 'Narrowed Down', hint: 'You filtered notes by tag or date.' },
];

/** Where transcribed text came from: the mic, or an imported recording. */
export type VoiceSource = 'mic' | 'import';

export type BleatAchievementEvent =
  /** A new note was saved by typing: Save in the new-note form, or starting dictation from a typed new-note draft. */
  | { type: 'note-saved' }
  /** A chunk of transcribed text was saved into a note. `intoExisting` is true when the note was already there before this dictation. */
  | { type: 'voice-text'; source: VoiceSource; intoExisting: boolean }
  /** A note was saved (from the form or by dictating) with this many more tags than it had before. */
  | { type: 'note-tags'; added: number }
  /** A tag was created or edited in Edit tags. */
  | { type: 'tag-managed' }
  /** The note search text changed to this. */
  | { type: 'search'; query: string }
  /** The Notes filters changed to this tag and date filter (`'all'` means not filtered). */
  | { type: 'filter'; tag: string; date: string };

/** The achievement ids an action earns. Repeats are fine: the shared engine awards each id once. */
export function achievementsFor(event: BleatAchievementEvent): string[] {
  switch (event.type) {
    case 'note-saved':
      return ['jotted-down'];
    case 'voice-text':
      if (event.source === 'import') return ['tape-deck'];
      return event.intoExisting ? ['first-words', 'keep-talking'] : ['first-words'];
    case 'note-tags':
      return event.added > 0 ? ['tagged'] : [];
    case 'tag-managed':
      return ['tag-manager'];
    case 'search':
      return event.query.trim() !== '' ? ['word-search'] : [];
    case 'filter':
      return event.tag !== 'all' || event.date !== 'all' ? ['narrowed-down'] : [];
  }
}

/** How many tags `next` has that `before` didn't. */
export function addedTagCount(before: readonly string[], next: readonly string[]): number {
  return next.filter((t) => !before.includes(t)).length;
}
