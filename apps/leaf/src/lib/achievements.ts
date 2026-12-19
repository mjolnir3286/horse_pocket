/**
 * Leaf achievements list and unlock helpers.
 * Pure TypeScript with no React or @hp/shared imports so node --test can run it.
 */

export type LeafAchievementId =
  | 'first-study'
  | 'exam-ready'
  | 'card-flipper'
  | 'ace'
  | 'bank-builder';

export interface LeafAchievementDef {
  id: LeafAchievementId;
  name: string;
  hint: string;
}

/** Short, punchy hints without leading "You" or filler words. */
export const LEAF_ACHIEVEMENTS: readonly LeafAchievementDef[] = [
  { id: 'first-study', name: 'First Study', hint: 'Finished a study session.' },
  { id: 'exam-ready', name: 'Exam Ready', hint: 'Completed an exam.' },
  { id: 'card-flipper', name: 'Card Flipper', hint: 'Finished a flashcard deck.' },
  { id: 'ace', name: 'Ace', hint: 'Scored 100% on a quiz.' },
  { id: 'bank-builder', name: 'Bank Builder', hint: 'Created a question bank.' },
];
