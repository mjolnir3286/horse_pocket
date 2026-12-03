/**
 * What History's meal cards and the Journal's day list show. The meal cards start collapsed, and a row is
 * a short line: a food is a name and calories, a journal entry is a title and a time. Pure TypeScript so
 * `node --test` can run it.
 */
import { formatClock, JOURNAL_KINDS, type JournalEntry } from './journal.ts';
import type { LogEntry } from './storage.ts';

/** Meal cards start collapsed every time History opens. */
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
  /** The entry's title, or its template name when it has none. */
  title: string;
  mood: string;
  /** Time of day only: History already shows the day. */
  time: string;
  medication: boolean;
}

export const journalRow = (e: JournalEntry): JournalRow => {
  const at = new Date(e.at);
  return {
    title: e.title || (JOURNAL_KINDS.find((k) => k.key === e.kind)?.label ?? 'Note'),
    mood: e.mood,
    time: formatClock(at, at),
    medication: e.kind === 'medication',
  };
};
