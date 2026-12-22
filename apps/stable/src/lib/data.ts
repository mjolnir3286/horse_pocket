/**
 * Stable's saved data: people, with a sanitizer for storage and imports.
 * Pure TypeScript with no React or `@hp/shared` imports, so `node --test` can run it.
 */
import {
  AVATAR_COLORS,
  CADENCES,
  CONTACT_LABELS,
  DETAIL_MAX,
  FIELD_MAX,
  MAX_CONTACTS,
  MAX_DATES,
  MAX_LINKS,
  MAX_NOTES,
  MAX_PEOPLE,
  MAX_TAGS,
  NAME_MAX,
  NOTE_MAX,
  ROLE_MAX,
  cleanTag,
  isValidDate,
  normalizeLinks,
  type Cadence,
  type ContactLabel,
  type ContactValue,
  type CustomDate,
  type NoteKind,
  type Person,
  type PersonLink,
  type PersonNote,
} from './people.ts';

/** People live in the `stable_data` IndexedDB database, one record per person in this store. Reset deletes the database. */
export const PEOPLE_STORE = 'people';

/** Alert rows for the Alerts sheet. Device-local, not in backups. */
export const ALERT_ITEMS_STORE = 'alert_items';

export const DATA_VERSION = 1;

export interface AppData {
  people: Person[];
}

export const EMPTY_DATA: AppData = { people: [] };

const ID_RE = /^[A-Za-z0-9-]{1,64}$/;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const line = (v: unknown, max: number) => text(v, max * 2).replace(/\s+/g, ' ').trim().slice(0, max);
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const validId = (v: unknown): v is string => typeof v === 'string' && ID_RE.test(v);
const date = (v: unknown) => (typeof v === 'string' && isValidDate(v) ? v : '');
const isoTime = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v.slice(0, 40) : '');

function contacts(v: unknown): ContactValue[] {
  return list(v, MAX_CONTACTS).flatMap((c) => {
    if (!isObject(c)) return [];
    const value = line(c.value, FIELD_MAX);
    if (!value) return [];
    const label = CONTACT_LABELS.includes(c.label as ContactLabel) ? (c.label as ContactLabel) : 'Other';
    return [{ label, value }];
  });
}

function tags(v: unknown): string[] {
  const seen = new Set<string>();
  return list(v, MAX_TAGS * 2).flatMap((t) => {
    const tag = typeof t === 'string' ? cleanTag(t) : '';
    if (!tag || seen.has(tag.toLowerCase())) return [];
    seen.add(tag.toLowerCase());
    return [tag];
  }).slice(0, MAX_TAGS);
}

function customDates(v: unknown): CustomDate[] {
  const seen = new Set<string>();
  return list(v, MAX_DATES).flatMap((d) => {
    if (!isObject(d) || !validId(d.id) || seen.has(d.id)) return [];
    const when = date(d.date);
    if (!when) return [];
    seen.add(d.id);
    return [{ id: d.id, label: line(d.label, NAME_MAX), date: when }];
  });
}

function links(v: unknown): PersonLink[] {
  return list(v, MAX_LINKS).flatMap((l) => {
    if (!isObject(l) || !validId(l.personId)) return [];
    const relation = line(l.relation, NAME_MAX);
    return relation ? [{ personId: l.personId, relation }] : [];
  });
}

function notes(v: unknown): PersonNote[] {
  const seen = new Set<string>();
  return list(v, MAX_NOTES).flatMap((n) => {
    if (!isObject(n) || !validId(n.id) || seen.has(n.id)) return [];
    const body = text(n.text, NOTE_MAX).trim();
    if (!body) return [];
    seen.add(n.id);
    const kind: NoteKind = n.kind === 'gift' ? 'gift' : 'note';
    return [{ id: n.id, kind, text: body, at: isoTime(n.at) || new Date(0).toISOString() }];
  });
}

/** Rebuilds one person from known fields, or null when it can't be used (no id or no name at all). */
export function sanitizePerson(raw: unknown): Person | null {
  if (!isObject(raw) || !validId(raw.id)) return null;
  const first = line(raw.first, NAME_MAX);
  const last = line(raw.last, NAME_MAX);
  if (!first && !last) return null;
  const color = AVATAR_COLORS.some((c) => c.value === raw.color) ? (raw.color as string) : AVATAR_COLORS[0].value;
  const cadence: Cadence = CADENCES.some((c) => c.key === raw.cadence) ? (raw.cadence as Cadence) : 'none';
  const lastCheckIn = date(raw.lastCheckIn);
  return {
    id: raw.id,
    first,
    last,
    role: line(raw.role, ROLE_MAX),
    tags: tags(raw.tags),
    color,
    phones: contacts(raw.phones),
    emails: contacts(raw.emails),
    address: text(raw.address, FIELD_MAX).trim(),
    workplace: line(raw.workplace, FIELD_MAX),
    favorites: text(raw.favorites, DETAIL_MAX).trim(),
    sizes: text(raw.sizes, DETAIL_MAX).trim(),
    dietary: text(raw.dietary, DETAIL_MAX).trim(),
    birthday: date(raw.birthday),
    anniversary: date(raw.anniversary),
    dates: customDates(raw.dates),
    cadence,
    lastCheckIn: lastCheckIn.startsWith('--') ? '' : lastCheckIn,
    links: links(raw.links),
    notes: notes(raw.notes),
    createdAt: isoTime(raw.createdAt) || new Date(0).toISOString(),
  };
}

/**
 * Rebuilds data from known fields only, from anything untrusted (storage or an imported backup).
 * Never copies unknown fields across. Links are made two-way. Returns null if the input isn't usable.
 */
export function sanitizeData(raw: unknown): AppData | null {
  if (!isObject(raw) || !Array.isArray(raw.people)) return null;
  const seen = new Set<string>();
  const people: Person[] = [];
  for (const item of raw.people.slice(0, MAX_PEOPLE)) {
    const person = sanitizePerson(item);
    if (person && !seen.has(person.id)) {
      seen.add(person.id);
      people.push(person);
    }
  }
  return { people: normalizeLinks(people) };
}

export function newId(): string {
  return crypto.randomUUID();
}
