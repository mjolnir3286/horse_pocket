/**
 * Bleat's saved data: notes and tags. Pure TypeScript with no React, so `node --test` can run it. Shared
 * helpers come from the pure `@hp/shared/ids` and `@hp/shared/safety` entry points.
 *
 * The data lives in the app's own IndexedDB database (`bleat_data`, named from `APP_ID`): one record per
 * note in `notes` and one per tag in `tags` (`saveCollection`, sorted after loading). Reset app data deletes
 * the whole database. The speech model is kept apart, in `bleat_model` (see modelPack.ts), and never backed up.
 */
import { localDayKey } from '@hp/shared/ids';
import { isPlainRecord } from '@hp/shared/safety';

export const NOTES_STORE = 'notes';
export const TAGS_STORE = 'tags';

/** IndexedDB version of `bleat_data`. 1: notes and tags. 2: plus the shared achievements store (#327). */
export const DB_VERSION = 2;

/** The app's own data version, written into backups. Bump it when the shape changes. */
export const DATA_VERSION = 1;

export const TITLE_MAX = 200;
export const TEXT_MAX = 200_000;
export const TAG_NAME_MAX = 40;
export const NOTES_MAX = 10_000;
export const TAGS_MAX = 200;

/** Optional tag colors. Bright enough to read on light and dark themes. */
export const TAG_COLORS = ['#8b5cf6', '#ec4899', '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6'] as const;

export interface Note {
  id: string;
  /** Set by the user. Empty means the note's first line is its title. */
  title: string;
  text: string;
  /** Tag ids. */
  tags: string[];
  /** ISO times. */
  createdAt: string;
  updatedAt: string;
}

export interface Tag {
  id: string;
  name: string;
  /** One of TAG_COLORS, or null for no color. */
  color: string | null;
}

export interface AppData {
  notes: Note[];
  tags: Tag[];
}

export const EMPTY_DATA: AppData = { notes: [], tags: [] };

/** The note's first non-empty line, trimmed and shortened. */
export function firstLine(text: string): string {
  const line = text.split('\n').find((l) => l.trim() !== '') ?? '';
  return line.trim().slice(0, TITLE_MAX);
}

/** What the list shows as the title: the user's title, else the first line, else "Untitled". */
export function noteTitle(note: Pick<Note, 'title' | 'text'>): string {
  return note.title.trim() || firstLine(note.text) || 'Untitled';
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const isoOr = (v: unknown, fallback: string) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : fallback);

export function sanitizeTag(raw: unknown): Tag | null {
  if (!isPlainRecord(raw)) return null;
  const id = str(raw.id, 100);
  const name = str(raw.name, TAG_NAME_MAX).trim();
  if (!id || !name) return null;
  const color = typeof raw.color === 'string' && (TAG_COLORS as readonly string[]).includes(raw.color) ? raw.color : null;
  return { id, name, color };
}

export function sanitizeNote(raw: unknown, tagIds: ReadonlySet<string>, now = new Date().toISOString()): Note | null {
  if (!isPlainRecord(raw)) return null;
  const id = str(raw.id, 100);
  if (!id) return null;
  const tags = Array.isArray(raw.tags) ? [...new Set(raw.tags.filter((t): t is string => typeof t === 'string' && tagIds.has(t)))] : [];
  const createdAt = isoOr(raw.createdAt, now);
  return {
    id,
    title: str(raw.title, TITLE_MAX),
    text: str(raw.text, TEXT_MAX),
    tags,
    createdAt,
    updatedAt: isoOr(raw.updatedAt, createdAt),
  };
}

/**
 * Rebuilds data from known fields only, from anything untrusted (storage or an imported backup).
 * Never copy unknown fields across. Returns null if the input isn't usable.
 */
export function sanitizeData(raw: unknown): AppData | null {
  if (!isPlainRecord(raw)) return null;
  const tags: Tag[] = [];
  const seenTags = new Set<string>();
  for (const t of Array.isArray(raw.tags) ? raw.tags.slice(0, TAGS_MAX) : []) {
    const tag = sanitizeTag(t);
    if (tag && !seenTags.has(tag.id)) {
      seenTags.add(tag.id);
      tags.push(tag);
    }
  }
  const notes: Note[] = [];
  const seenNotes = new Set<string>();
  for (const n of Array.isArray(raw.notes) ? raw.notes.slice(0, NOTES_MAX) : []) {
    const note = sanitizeNote(n, seenTags);
    if (note && !seenNotes.has(note.id)) {
      seenNotes.add(note.id);
      notes.push(note);
    }
  }
  return { notes, tags };
}

/** Tag names compare without case or extra spaces, so "Work" and "work " are the same tag. */
export const tagKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();

export function findTagByName(tags: readonly Tag[], name: string): Tag | undefined {
  const key = tagKey(name);
  return tags.find((t) => tagKey(t.name) === key);
}

/** Deleting a tag also takes it off every note. */
export function deleteTag(data: AppData, tagId: string): AppData {
  return {
    tags: data.tags.filter((t) => t.id !== tagId),
    notes: data.notes.map((n) => (n.tags.includes(tagId) ? { ...n, tags: n.tags.filter((t) => t !== tagId) } : n)),
  };
}

// ---- Notes list: date filter and sort ----

export type DateFilter = 'all' | 'today' | 'week' | 'month' | 'range';
export type NoteSort = 'newest' | 'oldest' | 'edited' | 'title';

function daysAgo(now: Date, days: number): string {
  const d = new Date(now);
  d.setDate(d.getDate() - days);
  return localDayKey(d);
}

/** Whether a note made at `createdAt` passes the date filter. Range ends are inclusive and either may be empty. */
export function matchesDate(createdAt: string, filter: DateFilter, range: { from: string; to: string }, now = new Date()): boolean {
  const day = localDayKey(new Date(createdAt));
  switch (filter) {
    case 'today':
      return day === localDayKey(now);
    case 'week':
      return day > daysAgo(now, 7);
    case 'month':
      return day > daysAgo(now, 30);
    case 'range': {
      const [from, to] = range.from && range.to && range.from > range.to ? [range.to, range.from] : [range.from, range.to];
      return (!from || day >= from) && (!to || day <= to);
    }
    default:
      return true;
  }
}

export function compareNotes(sort: NoteSort): (a: Note, b: Note) => number {
  switch (sort) {
    case 'oldest':
      return (a, b) => a.createdAt.localeCompare(b.createdAt);
    case 'edited':
      return (a, b) => b.updatedAt.localeCompare(a.updatedAt);
    case 'title':
      return (a, b) => noteTitle(a).localeCompare(noteTitle(b), undefined, { sensitivity: 'base' });
    default:
      return (a, b) => b.createdAt.localeCompare(a.createdAt);
  }
}
