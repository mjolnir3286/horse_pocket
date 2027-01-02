/**
 * The Journal: user-defined entry types with typed fields. Pure TypeScript so `node --test` can run it.
 *
 * A journal entry is a plain record. It has no nutrients, so it can never change calorie totals,
 * and there are no reminders, limits, or advice anywhere in this file. Entries are stored on this
 * device only and rebuilt from known fields whenever they are read or imported.
 */
import { dayKey } from './dates.ts';
import { PRESET_HUES, cleanHue, nextUnusedHue } from './colors.ts';

export type FieldKind = 'short' | 'long' | 'number' | 'choice' | 'mood' | 'section';

export const FIELD_KINDS: { key: FieldKind; label: string }[] = [
  { key: 'short', label: 'Short text' },
  { key: 'long', label: 'Long text' },
  { key: 'number', label: 'Number' },
  { key: 'choice', label: 'Choice' },
  { key: 'mood', label: 'Mood' },
  { key: 'section', label: 'Section' },
];

export const MAX_CUSTOM_FIELDS = 10;

export function countedFields(fields: readonly JournalField[]): number {
  return fields.filter((f) => f.kind !== 'section').length;
}

/** Emoji for Mood fields. Stored as the emoji itself, and anything not in this list is dropped. */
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

export const TITLE_MAX = 120;
export const SHORT_MAX = 80;
export const TEXT_MAX = 5000;
export const TYPE_NAME_MAX = 40;
export const FIELD_NAME_MAX = 40;
export const CHOICE_MAX = 40;
const MAX_ENTRIES = 10000;
const MAX_TYPES = 200;
const MAX_FIELDS = 40;
const MAX_CHOICES = 40;
const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

/** Stable ids for the built-in presets. Achievements key off these. */
export const PRESET_MEDICATION = 'preset-medication';
export const PRESET_THOUGHTS = 'preset-thoughts';
export const PRESET_NOTE = 'preset-note';
export const FIELD_MED_DOSE = 'preset-medication-dose';
export const FIELD_THOUGHTS_MOOD = 'preset-thoughts-mood';
export const FIELD_THOUGHTS_NOTES = 'preset-thoughts-notes';
export const FIELD_NOTE_NOTES = 'preset-note-notes';

export interface JournalField {
  id: string;
  name: string;
  kind: FieldKind;
  /** Choice fields only. */
  options: string[];
}

export interface JournalType {
  id: string;
  name: string;
  /** Medication, Thoughts and Note start as presets. Users can still rename, edit or delete them. */
  builtIn: boolean;
  trackByTitle: boolean;
  /** When on, entries of this type show Log again. */
  logAgain: boolean;
  /** Stored hue. */
  hue: number;
  /** Display order. Missing on older saves; load fills it in. */
  order?: number;
  fields: JournalField[];
}

export interface JournalEntry {
  id: string;
  typeId: string;
  /** When it happened, as an ISO timestamp. */
  at: string;
  /** Local day of `at`, YYYY-MM-DD. Always recomputed from `at` when read. */
  date: string;
  title: string;
  /** Field values keyed by stable field id. */
  values: Record<string, string>;
  createdAt: string;
}

export interface TitleColor {
  id: string;
  typeId: string;
  /** `medKey` of the title. */
  key: string;
  /** Title as last saved. */
  name: string;
  hue: number;
}

export interface JournalData {
  types: JournalType[];
  titleColors: TitleColor[];
  /** Which types History shows. Never empty while types exist. */
  filter: string[];
  entries: JournalEntry[];
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const isFieldKind = (v: unknown): v is FieldKind => FIELD_KINDS.some((k) => k.key === v);
const validIso = (v: unknown): string | null => {
  if (typeof v !== 'string') return null;
  const t = new Date(v);
  return Number.isNaN(t.getTime()) ? null : t.toISOString();
};
const fallbackId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export const medKey = (title: string) => title.trim().toLowerCase();

export const titleColorId = (typeId: string, key: string) => `${typeId}:${key}`;

export function presetTypes(): JournalType[] {
  return [
    {
      id: PRESET_MEDICATION,
      name: 'Medication',
      order: 0,
      builtIn: true,
      trackByTitle: true,
      logAgain: true,
      hue: PRESET_HUES.medication,
      fields: [{ id: FIELD_MED_DOSE, name: 'Dose', kind: 'short', options: [] }],
    },
    {
      id: PRESET_THOUGHTS,
      name: 'Thoughts',
      order: 1,
      builtIn: true,
      trackByTitle: false,
      logAgain: false,
      hue: PRESET_HUES.thoughts,
      fields: [
        { id: FIELD_THOUGHTS_MOOD, name: 'Mood', kind: 'mood', options: [] },
        { id: FIELD_THOUGHTS_NOTES, name: 'Notes', kind: 'long', options: [] },
      ],
    },
    {
      id: PRESET_NOTE,
      name: 'Note',
      order: 2,
      builtIn: true,
      trackByTitle: false,
      logAgain: false,
      hue: PRESET_HUES.note,
      fields: [{ id: FIELD_NOTE_NOTES, name: 'Notes', kind: 'long', options: [] }],
    },
  ];
}

export const emptyJournal = (): JournalData => {
  const types = presetTypes();
  return { types, titleColors: [], filter: types.map((t) => t.id), entries: [] };
};

export function cleanField(v: unknown): JournalField | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (!isFieldKind(o.kind)) return null;
  const name = str(o.name).trim().slice(0, FIELD_NAME_MAX);
  if (!name) return null;
  const options: string[] = [];
  if (o.kind === 'choice' && Array.isArray(o.options)) {
    const seen = new Set<string>();
    for (const item of o.options) {
      const opt = str(item).trim().slice(0, CHOICE_MAX);
      const key = opt.toLowerCase();
      if (!opt || seen.has(key)) continue;
      seen.add(key);
      options.push(opt);
      if (options.length >= MAX_CHOICES) break;
    }
  }
  return {
    id: str(o.id).slice(0, 100) || fallbackId(),
    name,
    kind: o.kind,
    options,
  };
}

export function cleanType(v: unknown): JournalType | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const name = str(o.name).trim().slice(0, TYPE_NAME_MAX);
  if (!name) return null;
  const fields: JournalField[] = [];
  const seen = new Set<string>();
  if (Array.isArray(o.fields)) {
    for (const item of o.fields) {
      const field = cleanField(item);
      if (!field || seen.has(field.id)) continue;
      seen.add(field.id);
      fields.push(field);
      if (fields.length >= MAX_FIELDS) break;
    }
  }
  const hue = cleanHue(o.hue) ?? PRESET_HUES.note;
  return {
    id: str(o.id).slice(0, 100) || fallbackId(),
    name,
    builtIn: o.builtIn === true,
    trackByTitle: o.trackByTitle === true,
    logAgain: typeof o.logAgain === 'boolean' ? o.logAgain : str(o.id) === PRESET_MEDICATION,
    hue,
    ...(typeof o.order === 'number' && Number.isFinite(o.order) ? { order: o.order } : {}),
    fields,
  };
}

const KIND_TO_PRESET: Record<string, string> = {
  medication: PRESET_MEDICATION,
  thoughts: PRESET_THOUGHTS,
  note: PRESET_NOTE,
};

/** True when a stored entry still uses the old kind/dose/mood/text shape. */
export const isLegacyEntry = (v: unknown): boolean => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  return typeof o.kind === 'string' && typeof o.typeId !== 'string';
};

function valuesFromLegacy(o: Record<string, unknown>): { typeId: string; values: Record<string, string> } | null {
  const kind = str(o.kind);
  const typeId = KIND_TO_PRESET[kind];
  if (!typeId) return null;
  const values: Record<string, string> = {};
  if (kind === 'medication') {
    const dose = str(o.dose).trim().slice(0, SHORT_MAX);
    if (dose) values[FIELD_MED_DOSE] = dose;
  } else if (kind === 'thoughts') {
    const mood = str(o.mood);
    if (MOODS.some((m) => m.emoji === mood)) values[FIELD_THOUGHTS_MOOD] = mood;
    const text = str(o.text).slice(0, TEXT_MAX);
    if (text) values[FIELD_THOUGHTS_NOTES] = text;
  } else {
    const text = str(o.text).slice(0, TEXT_MAX);
    if (text) values[FIELD_NOTE_NOTES] = text;
  }
  return { typeId, values };
}

function cleanValues(raw: unknown, type: JournalType | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !type) return out;
  const o = raw as Record<string, unknown>;
  for (const field of type.fields) {
    const value = cleanFieldValue(field, o[field.id]);
    if (value) out[field.id] = value;
  }
  return out;
}

export function cleanFieldValue(field: JournalField, raw: unknown): string {
  if (field.kind === 'mood') {
    const mood = str(raw);
    return MOODS.some((m) => m.emoji === mood) ? mood : '';
  }
  if (field.kind === 'number') {
    const t = str(raw).trim();
    if (t === '') return '';
    const n = Number(t.replace(',', '.'));
    return Number.isFinite(n) ? t.slice(0, SHORT_MAX) : '';
  }
  if (field.kind === 'choice') {
    // Keep a stored value even after that option is removed. New picks still use the current list.
    return str(raw).trim().slice(0, CHOICE_MAX);
  }
  if (field.kind === 'short') return str(raw).trim().slice(0, SHORT_MAX);
  if (field.kind === 'section') return '';
  return str(raw).slice(0, TEXT_MAX);
}

export function typeById(types: readonly JournalType[], id: string): JournalType | undefined {
  return types.find((t) => t.id === id);
}

/** Rebuilds one entry from known fields only. Old kind/dose/mood/text entries are migrated. */
export function cleanJournalEntry(v: unknown, types: readonly JournalType[] = presetTypes()): JournalEntry | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const at = validIso(o.at);
  if (!at) return null;
  let typeId = str(o.typeId).slice(0, 100);
  let valuesRaw: unknown = o.values;
  if (!typeId && isLegacyEntry(o)) {
    const migrated = valuesFromLegacy(o);
    if (!migrated) return null;
    typeId = migrated.typeId;
    valuesRaw = migrated.values;
  }
  const type = typeById(types, typeId);
  if (!type) return null;
  const title = str(o.title).trim().slice(0, TITLE_MAX);
  const values = cleanValues(valuesRaw, type);
  // Stored entries stay even if a later field delete left them empty. New saves still use canSaveEntry.
  const stored = str(o.id).slice(0, 100) !== '';
  if (!stored && !canSaveEntry(type, title, values)) return null;
  return {
    id: str(o.id).slice(0, 100) || fallbackId(),
    typeId,
    at,
    date: dayKey(new Date(at)),
    title,
    values,
    createdAt: validIso(o.createdAt) ?? at,
  };
}

export function canSaveEntry(type: JournalType, title: string, values: Record<string, string>): boolean {
  if (type.trackByTitle) return title.trim() !== '';
  if (title.trim()) return true;
  return type.fields.some((f) => f.kind !== 'section' && (values[f.id] ?? '').trim() !== '');
}

export function cleanTitleColor(v: unknown): TitleColor | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const typeId = str(o.typeId).slice(0, 100);
  const key = medKey(str(o.key) || str(o.name));
  const hue = cleanHue(o.hue);
  if (!typeId || !key || hue == null) return null;
  return {
    id: str(o.id).slice(0, 120) || titleColorId(typeId, key),
    typeId,
    key,
    name: str(o.name).trim().slice(0, TITLE_MAX) || key,
    hue,
  };
}

/** Give every tracked title a stored hue, keeping colors already saved. */
export function assignMissingTitleColors(
  types: readonly JournalType[],
  entries: readonly JournalEntry[],
  existing: readonly TitleColor[]
): TitleColor[] {
  const byId = new Map(existing.map((c) => [c.id, c]));
  const reserved = types.map((t) => t.hue);
  const tracked = new Set(types.filter((t) => t.trackByTitle).map((t) => t.id));
  const ordered = [...entries].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  for (const entry of ordered) {
    if (!tracked.has(entry.typeId)) continue;
    const key = medKey(entry.title);
    if (!key) continue;
    const id = titleColorId(entry.typeId, key);
    if (byId.has(id)) {
      const prev = byId.get(id)!;
      if (entry.title.trim()) byId.set(id, { ...prev, name: entry.title.trim() });
      continue;
    }
    const used = [...byId.values()].filter((c) => c.typeId === entry.typeId).map((c) => c.hue);
    const hue = nextUnusedHue([...used, ...reserved]);
    byId.set(id, { id, typeId: entry.typeId, key, name: entry.title.trim() || key, hue });
  }
  return [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

function cleanTypes(raw: unknown): JournalType[] {
  const types: JournalType[] = [];
  const seen = new Set<string>();
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const type = cleanType(item);
      if (!type || seen.has(type.id)) continue;
      seen.add(type.id);
      types.push(type);
      if (types.length >= MAX_TYPES) break;
    }
  }
  return sortTypes(types);
}

/** Saved order when every type has one; otherwise presets first, then the rest in the given order. */
export function sortTypes(types: JournalType[]): JournalType[] {
  if (types.length > 0 && types.every((t) => typeof t.order === 'number')) {
    return [...types].sort((a, b) => (a.order! - b.order!) || (a.id < b.id ? -1 : 1));
  }
  const presetOrder = [PRESET_MEDICATION, PRESET_THOUGHTS, PRESET_NOTE];
  const presets = presetOrder.map((id) => types.find((t) => t.id === id)).filter((t): t is JournalType => Boolean(t));
  const rest = types.filter((t) => !presetOrder.includes(t.id));
  return [...presets, ...rest].map((t, i) => ({ ...t, order: i }));
}

export function withTypeOrder(types: readonly JournalType[]): JournalType[] {
  return types.map((t, i) => ({ ...t, order: i }));
}

/** Rebuilds the whole Journal from known fields. Old backups without types are migrated to presets. */
export function cleanJournal(raw: unknown): JournalData {
  const out = emptyJournal();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const o = raw as Record<string, unknown>;
  const hadTypes = Array.isArray(o.types);
  let types = cleanTypes(o.types);
  if (!hadTypes) types = presetTypes();
  out.types = types;
  if (types.length === 0) {
    out.filter = [];
    out.entries = [];
    out.titleColors = [];
    return out;
  }

  const filterIds = types.map((t) => t.id);
  if (Array.isArray(o.filter)) {
    const mapped = (o.filter as unknown[])
      .map((item) => {
        const s = str(item);
        return KIND_TO_PRESET[s] ?? s;
      })
      .filter((id) => filterIds.includes(id));
    const unique = [...new Set(mapped)];
    if (unique.length > 0) out.filter = unique;
    else out.filter = [...filterIds];
  } else {
    out.filter = [...filterIds];
  }

  if (Array.isArray(o.entries)) {
    const seen = new Set<string>();
    for (const item of o.entries) {
      const entry = cleanJournalEntry(item, types);
      if (!entry || seen.has(entry.id)) continue;
      seen.add(entry.id);
      out.entries.push(entry);
    }
    out.entries.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
    out.entries = out.entries.slice(-MAX_ENTRIES);
  }

  const colors: TitleColor[] = [];
  const seenColors = new Set<string>();
  if (Array.isArray(o.titleColors)) {
    for (const item of o.titleColors) {
      const color = cleanTitleColor(item);
      if (!color || seenColors.has(color.id) || !filterIds.includes(color.typeId)) continue;
      seenColors.add(color.id);
      colors.push(color);
    }
  }
  out.titleColors = assignMissingTitleColors(types, out.entries, colors);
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
 * Relative time for the "last logged" line: "just now", "25 min ago", "5 hours ago", "3 days ago".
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

export function lastLoggedNote(
  entry: JournalEntry,
  entries: readonly JournalEntry[],
  type: JournalType | undefined,
  now: Date = new Date()
): string | null {
  if (!type?.trackByTitle) return null;
  const key = medKey(entry.title);
  let latest = entry;
  for (const e of entries) {
    if (e.typeId === entry.typeId && medKey(e.title) === key && e.at > latest.at) latest = e;
  }
  const verb = type.id === PRESET_MEDICATION ? 'last taken' : 'last logged';
  return `${verb} ${lastTakenLabel(latest.at, now)}`;
}

/** Kept for older tests: medication "last taken" note. */
export function lastTakenNote(entry: JournalEntry, entries: readonly JournalEntry[], now: Date = new Date()): string | null {
  return lastLoggedNote(entry, entries, { id: entry.typeId, name: '', builtIn: false, trackByTitle: entry.typeId === PRESET_MEDICATION, logAgain: entry.typeId === PRESET_MEDICATION, hue: 0, fields: [] }, now);
}

export function fieldValue(entry: JournalEntry, fieldId: string): string {
  return entry.values[fieldId] ?? '';
}

export function moodOf(entry: JournalEntry, type: JournalType | undefined): string {
  const field = type?.fields.find((f) => f.kind === 'mood');
  return field ? fieldValue(entry, field.id) : '';
}

export function shortPreview(entry: JournalEntry, type: JournalType | undefined): string {
  if (!type) return '';
  for (const field of type.fields) {
    if (field.kind !== 'short') continue;
    const value = fieldValue(entry, field.id);
    if (value) return value;
  }
  return '';
}

/** Text a header search can match on. */
export function journalSearchText(e: JournalEntry, types: readonly JournalType[]): readonly string[] {
  const type = typeById(types, e.typeId);
  return [e.title, type?.name ?? '', ...Object.values(e.values)];
}

export interface JournalForm {
  typeId: string;
  title: string;
  values: Record<string, string>;
  when: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** A Date as `YYYY-MM-DDTHH:mm`, local time, for a `datetime-local` input. */
export const toLocalInput = (d: Date): string =>
  `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

export const emptyJournalForm = (typeId: string = PRESET_MEDICATION, now: Date = new Date()): JournalForm => ({
  typeId,
  title: '',
  values: {},
  when: toLocalInput(now),
});

export const formFromJournalEntry = (e: JournalEntry): JournalForm => ({
  typeId: e.typeId,
  title: e.title,
  values: { ...e.values },
  when: toLocalInput(new Date(e.at)),
});

export type JournalResult = { ok: true; entry: JournalEntry } | { ok: false; error: string };

/** Checks the form and builds the entry. Pass `existing` to keep an entry's id when editing it. */
export function applyJournalForm(
  form: JournalForm,
  existing: JournalEntry | null,
  newId: () => string,
  types: readonly JournalType[],
  now: Date = new Date()
): JournalResult {
  const type = typeById(types, form.typeId);
  if (!type) return { ok: false, error: 'Choose a journal type.' };
  const when = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(form.when) ? new Date(form.when) : null;
  if (!when || Number.isNaN(when.getTime())) return { ok: false, error: 'Choose a date and time.' };
  const title = form.title.trim();
  const values: Record<string, string> = {};
  for (const field of type.fields) {
    const value = cleanFieldValue(field, form.values[field.id] ?? '');
    if (value) values[field.id] = value;
  }
  if (type.trackByTitle && !title) return { ok: false, error: 'Enter a title.' };
  if (!canSaveEntry(type, title, values)) return { ok: false, error: 'Add a title or fill in a field.' };
  const entry = cleanJournalEntry(
    {
      id: existing?.id ?? newId(),
      typeId: type.id,
      at: when.toISOString(),
      title,
      values,
      createdAt: existing?.createdAt ?? now.toISOString(),
    },
    types
  );
  return entry ? { ok: true, entry } : { ok: false, error: 'That entry could not be saved.' };
}

export function renameType(types: readonly JournalType[], id: string, name: string): JournalType[] {
  const next = name.trim().slice(0, TYPE_NAME_MAX);
  if (!next) return [...types];
  if (types.some((t) => t.id !== id && t.name.trim().toLowerCase() === next.toLowerCase())) return [...types];
  return types.map((t) => (t.id === id ? { ...t, name: next } : t));
}

export function renameField(types: readonly JournalType[], typeId: string, fieldId: string, name: string): JournalType[] {
  const next = name.trim().slice(0, FIELD_NAME_MAX);
  if (!next) return [...types];
  return types.map((t) =>
    t.id === typeId ? { ...t, fields: t.fields.map((f) => (f.id === fieldId ? { ...f, name: next } : f)) } : t
  );
}

export function addField(types: readonly JournalType[], typeId: string, field: JournalField): JournalType[] {
  return types.map((t) => {
    if (t.id !== typeId || t.fields.length >= MAX_FIELDS) return t;
    if (field.kind !== 'section' && countedFields(t.fields) >= MAX_CUSTOM_FIELDS) return t;
    return { ...t, fields: [...t.fields, field] };
  });
}

/** Remove a field and strip its values from that type's entries. Field ids on other fields stay. */
export function deleteField(
  types: readonly JournalType[],
  entries: readonly JournalEntry[],
  typeId: string,
  fieldId: string
): { types: JournalType[]; entries: JournalEntry[]; stripped: number } {
  let stripped = 0;
  const nextEntries = entries.map((e) => {
    if (e.typeId !== typeId || !(fieldId in e.values)) return e;
    stripped += 1;
    const values = { ...e.values };
    delete values[fieldId];
    return { ...e, values };
  });
  return {
    types: types.map((t) => (t.id === typeId ? { ...t, fields: t.fields.filter((f) => f.id !== fieldId) } : t)),
    entries: nextEntries,
    stripped,
  };
}

export function deleteType(
  data: JournalData,
  typeId: string
): { data: JournalData; removed: number } {
  if (data.types.length <= 1) return { data, removed: 0 };
  const removed = data.entries.filter((e) => e.typeId === typeId).length;
  const types = data.types.filter((t) => t.id !== typeId);
  const filter = data.filter.filter((id) => id !== typeId);
  return {
    data: {
      types,
      titleColors: data.titleColors.filter((c) => c.typeId !== typeId),
      filter: filter.length > 0 ? filter : types.map((t) => t.id),
      entries: data.entries.filter((e) => e.typeId !== typeId),
    },
    removed,
  };
}

export function countFieldValues(entries: readonly JournalEntry[], typeId: string, fieldId: string): number {
  return entries.filter((e) => e.typeId === typeId && (e.values[fieldId] ?? '').trim() !== '').length;
}

export function ensureTitleColor(data: JournalData, entry: JournalEntry): TitleColor[] {
  const type = typeById(data.types, entry.typeId);
  if (!type?.trackByTitle) return data.titleColors;
  return assignMissingTitleColors(data.types, [entry], data.titleColors);
}

export function titleHue(colors: readonly TitleColor[], typeId: string, title: string): number | null {
  const key = medKey(title);
  return colors.find((c) => c.typeId === typeId && c.key === key)?.hue ?? null;
}
