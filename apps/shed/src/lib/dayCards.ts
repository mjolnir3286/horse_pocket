/**
 * What Today's meal cards and journal rows show. The meal cards start collapsed, and a row is
 * a short line: a food is a name and calories, a journal entry is a title and a time. Pure TypeScript so
 * `node --test` can run it.
 */
import { formatClock, moodOf, shortPreview, type JournalEntry, type JournalType } from './journal.ts';
import type { LogEntry } from './storage.ts';

/** Meal cards start collapsed every time Today opens. */
export const CARDS_START_OPEN = false;

export type DayCardKey = 'breakfast' | 'lunch' | 'dinner' | 'snacks';

/** Which cards the user has opened. Anything not listed uses the default (collapsed). */
export type OpenCards = Partial<Record<DayCardKey, boolean>>;

/**
 * Whether a card is open. While a header search is typed every card is open, so results are never
 * hidden behind a collapsed card.
 */
export const isCardOpen = (open: OpenCards, key: DayCardKey, searching: boolean): boolean =>
  searching || (open[key] ?? CARDS_START_OPEN);

export interface FoodRow {
  name: string;
  /** Calories for the amount eaten, or an en dash when unknown. */
  calories: string;
}

export const foodRow = (e: LogEntry): FoodRow => ({
  name: e.name,
  calories: e.nutrients.calories == null ? '–' : Math.round(e.nutrients.calories).toLocaleString(),
});

export interface JournalRow {
  title: string;
  mood: string;
  preview: string;
  time: string;
}

export const journalRow = (e: JournalEntry, type: JournalType | undefined): JournalRow => {
  const at = new Date(e.at);
  return {
    title: e.title || type?.name || 'Entry',
    mood: moodOf(e, type),
    preview: shortPreview(e, type),
    time: formatClock(at, at),
  };
};
