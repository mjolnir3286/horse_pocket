/**
 * The Journal: medication, thoughts, and notes. Pure TypeScript so `node --test` can run it.
 *
 * A journal entry is a plain record. It has no nutrients, so it can never change calorie totals,
 * and there are no reminders, limits, or advice anywhere in this file. Entries are stored on this
 * device only and rebuilt from known fields whenever they are read or imported.
 */
import { dayKey } from './dates.ts';

export type JournalKind = 'medication' | 'thoughts' | 'note';

export const JOURNAL_KINDS: { key: JournalKind; label: string }[] = [
  { key: 'medication', label: 'Medication' },
  { key: 'thoughts', label: 'Thoughts' },
  { key: 'note', label: 'Note' },
];

/** Emoji for Thoughts. Stored as the emoji itself, and anything not in this list is dropped. */
export const MOODS: { emoji: string; label: string }[] = [
  { emoji: '😄', label: 'Happy' },
  { emoji: '🙂', label: 'Good' },
  { emoji: '😐', label: 'Neutral' },
  { emoji: '😕', label: 'Unsure' },
  { emoji: '😢', label: 'Sad' },
  { emoji: '😠', label: 'Angry' },
  { emoji: '😰', label: 'Anxious' },
  { emoji: '😴', label: 'Tired' },
];

/** A medication drops off the "last taken" line this many days after its last entry. Its entries stay in History. */
export const LAST_TAKEN_DAYS = 30;

export const TITLE_MAX = 120;
export const DOSE_MAX = 80;
export const TEXT_MAX = 5000;
const MAX_ENTRIES = 10000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

export interface JournalEntry {
  id: string;
  kind: JournalKind;
  /** When it happened, as an ISO timestamp. */
  at: string;
  /** Local day of `at`, YYYY-MM-DD. Always recomputed from `at` when read. */
  date: string;
  /** The medication name, or the title of a thought or note. */
  title: string;
  /** Medication only. Free text. */
  dose: string;
  /** Thoughts only: one of MOODS, or empty. */
  mood: string;
  text: string;
  createdAt: string;
}

export interface JournalData {
  /** Off by default. Turning it off hides the Journal; the entries stay saved. */
  enabled: boolean;
  entries: JournalEntry[];
}

export const emptyJournal = (): JournalData => ({ enabled: false, entries: [] });

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const isKind = (v: unknown): v is JournalKind => JOURNAL_KINDS.some((k) => k.key === v);
const validIso = (v: unknown): string | null => {
  if (typeof v !== 'string') return null;
  const t = new Date(v);
  return Number.isNaN(t.getTime()) ? null : t.toISOString();
};
const fallbackId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** Rebuilds one entry from known fields only. Anything else on the object (a `nutrients` field, say) is dropped. */
export function cleanJournalEntry(v: unknown): JournalEntry | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (!isKind(o.kind)) return null;
  const at = validIso(o.at);
  if (!at) return null;
  const kind = o.kind;
  const title = str(o.title).trim().slice(0, TITLE_MAX);
  const text = str(o.text).slice(0, TEXT_MAX);
  if (kind === 'medication' ? !title : !title && !text.trim()) return null;
  const mood = str(o.mood);
  return {
    id: str(o.id).slice(0, 100) || fallbackId(),
    kind,
    at,
    date: dayKey(new Date(at)),
    title,
    dose: kind === 'medication' ? str(o.dose).trim().slice(0, DOSE_MAX) : '',
    mood: kind === 'thoughts' && MOODS.some((m) => m.emoji === mood) ? mood : '',
    text: kind === 'medication' ? '' : text,
    createdAt: validIso(o.createdAt) ?? at,
  };
}

/** Rebuilds the whole Journal from known fields: oldest first, unique ids, capped in size. */
export function cleanJournal(raw: unknown): JournalData {
  const out = emptyJournal();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const o = raw as Record<string, unknown>;
  out.enabled = o.enabled === true;
  if (Array.isArray(o.entries)) {
    const seen = new Set<string>();
    for (const item of o.entries) {
      const entry = cleanJournalEntry(item);
      if (!entry || seen.has(entry.id)) continue;
      seen.add(entry.id);
      out.entries.push(entry);
    }
    out.entries.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
    out.entries = out.entries.slice(-MAX_ENTRIES);
  }
  return out;
}

/** The entries grouped by local day, each day oldest first. Built once per change. */
export function indexJournalByDate(entries: readonly JournalEntry[]): Map<string, JournalEntry[]> {
  const out = new Map<string, JournalEntry[]>();
  for (const entry of entries) {
    const list = out.get(entry.date);
    if (list) list.push(entry);
    else out.set(entry.date, [entry]);
  }
  for (const list of out.values()) list.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  return out;
}

export interface LastTakenItem {
  /** The name as written on the latest entry. */
  name: string;
  /** The latest entry for this medication. Tapping the line opens it. */
  entry: JournalEntry;
}

const medKey = (title: string) => title.trim().toLowerCase();

/**
 * One item per medication: its latest entry, newest first. A medication is left off once its
 * latest entry is LAST_TAKEN_DAYS or more days old. A time in the future counts as the latest.
 */
export function lastTaken(entries: readonly JournalEntry[], now: Date = new Date()): LastTakenItem[] {
  const cutoff = now.getTime() - LAST_TAKEN_DAYS * DAY_MS;
  const latest = new Map<string, JournalEntry>();
  for (const e of entries) {
    if (e.kind !== 'medication') continue;
    const k = medKey(e.title);
    const prev = latest.get(k);
    if (!prev || e.at > prev.at) latest.set(k, e);
  }
  return [...latest.values()]
    .filter((e) => new Date(e.at).getTime() > cutoff)
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
    .map((entry) => ({ name: entry.title, entry }));
}

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

/** "5:30 PM" for today, and a short day plus time for any other day. */
export function formatClock(at: Date, now: Date = new Date()): string {
  const time = at.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (dayKey(at) === dayKey(now)) return time;
  const day = at.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(at.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
  return `${day}, ${time}`;
}

/**
 * Relative time for the "last taken" line: "just now", "25 min ago", "5 hours ago", "3 days ago".
 * Never a date. A time set more than a minute ahead shows the time instead of "ago".
 */
export function lastTakenLabel(atIso: string, now: Date = new Date()): string {
  const at = new Date(atIso);
  const diff = now.getTime() - at.getTime();
  if (diff < -MINUTE_MS) return `at ${formatClock(at, now)}`;
  const minutes = Math.floor(diff / MINUTE_MS);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${plural(hours, 'hour')} ago`;
  return `${plural(Math.floor(diff / DAY_MS), 'day')} ago`;
}

/**
 * The small note on a medication row and its details card: "last taken 5 hours ago", measured
 * from that medication's latest entry, however old it is. Null for thoughts and notes.
 */
export function lastTakenNote(entry: JournalEntry, entries: readonly JournalEntry[], now: Date = new Date()): string | null {
  if (entry.kind !== 'medication') return null;
  const key = medKey(entry.title);
  let latest = entry;
  for (const e of entries) {
    if (e.kind === 'medication' && medKey(e.title) === key && e.at > latest.at) latest = e;
  }
  return `last taken ${lastTakenLabel(latest.at, now)}`;
}

/** Text a header search can match on. */
export function journalSearchText(e: JournalEntry): readonly string[] {
  return [e.title, e.dose, e.text, JOURNAL_KINDS.find((k) => k.key === e.kind)?.label ?? ''];
}

/** What the form edits. `when` is a local date and time as a `datetime-local` input writes it. */
export interface JournalForm {
  kind: JournalKind;
  title: string;
  dose: string;
  mood: string;
  text: string;
  when: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** A Date as `YYYY-MM-DDTHH:mm`, local time, for a `datetime-local` input. */
export const toLocalInput = (d: Date): string =>
  `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

export const emptyJournalForm = (kind: JournalKind = 'medication', now: Date = new Date()): JournalForm => ({
  kind,
  title: '',
  dose: '',
  mood: '',
  text: '',
  when: toLocalInput(now),
});

export const formFromJournalEntry = (e: JournalEntry): JournalForm => ({
  kind: e.kind,
  title: e.title,
  dose: e.dose,
  mood: e.mood,
  text: e.text,
  when: toLocalInput(new Date(e.at)),
});

export type JournalResult = { ok: true; entry: JournalEntry } | { ok: false; error: string };

/** Checks the form and builds the entry. Pass `existing` to keep an entry's id when editing it. */
export function applyJournalForm(form: JournalForm, existing: JournalEntry | null, newId: () => string, now: Date = new Date()): JournalResult {
  const when = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(form.when) ? new Date(form.when) : null;
  if (!when || Number.isNaN(when.getTime())) return { ok: false, error: 'Choose a date and time.' };
  const title = form.title.trim();
  const text = form.text.trim();
  if (form.kind === 'medication' && !title) return { ok: false, error: 'Enter the medication name.' };
  if (form.kind !== 'medication' && !title && !text) return { ok: false, error: 'Add a title or some text.' };
  const entry = cleanJournalEntry({
    id: existing?.id ?? newId(),
    kind: form.kind,
    at: when.toISOString(),
    title,
    dose: form.dose,
    mood: form.mood,
    text: form.text,
    createdAt: existing?.createdAt ?? now.toISOString(),
  });
  return entry ? { ok: true, entry } : { ok: false, error: 'That entry could not be saved.' };
}
