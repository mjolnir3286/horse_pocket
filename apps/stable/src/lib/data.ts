/**
 * Stable's saved data: people plus the tags, custom fields and custom dates the user manages, and the
 * name shown on the user's own node in the graph. Includes a sanitizer for storage and imports that
 * also brings older data forward (fixed detail fields, anniversaries and gift ideas from 0.1.0).
 * Pure TypeScript with no React or `@hp/shared` imports, so `node --test` can run it.
 */
import {
  AVATAR_COLORS,
  CADENCES,
  CONTACT_LABELS,
  DEFAULT_TAGS,
  DEFAULT_TAG_COLORS,
  DETAIL_MAX,
  FIELD_MAX,
  MAX_CONTACTS,
  MAX_DATES,
  MAX_FIELDS,
  MAX_FIELD_DEFS,
  MAX_LINKS,
  MAX_NOTES,
  MAX_PEOPLE,
  MAX_TAGS,
  MAX_TAG_DEFS,
  NAME_MAX,
  NOTE_MAX,
  ROLE_MAX,
  TAG_COLOR_KEYS,
  TAG_MAX,
  cleanTag,
  isValidDate,
  normalizeLinks,
  type Cadence,
  type ContactLabel,
  type ContactValue,
  type FieldDef,
  type Person,
  type PersonDate,
  type PersonField,
  type PersonLink,
  type PersonNote,
  type TagDef,
} from './people.ts';

/** People live in the `stable_data` IndexedDB database, one record per person in this store. Reset deletes the database. */
export const PEOPLE_STORE = 'people';

/** Tags, custom fields, custom dates and the user's graph name, as one document. In backups. */
export const SETTINGS_STORE = 'settings';

/** Alert rows for the Alerts sheet. Device-local, not in backups. */
export const ALERT_ITEMS_STORE = 'alert_items';

/** IndexedDB version: 2 added the settings store. */
export const DB_VERSION = 2;

/** Backup data version: 2 added tags, custom fields, custom dates and the graph name. Version 1 backups still import. */
export const DATA_VERSION = 2;

export const ME_NAME_MAX = 40;

export interface Settings {
  tags: TagDef[];
  fields: FieldDef[];
  dateFields: FieldDef[];
  /** The user's name on their node in the graph. Empty shows "Me". */
  meName: string;
}

export interface AppData extends Settings {
  people: Person[];
}

/** Old fixed detail fields, moved into custom fields with these names. */
export const LEGACY_FIELDS: readonly { key: 'workplace' | 'favorites' | 'sizes' | 'dietary'; name: string }[] = [
  { key: 'workplace', name: 'Workplace' },
  { key: 'favorites', name: 'Favorites' },
  { key: 'sizes', name: 'Sizes' },
  { key: 'dietary', name: 'Allergies & dietary' },
];

/** The old Anniversary date, moved into a custom date with this name. */
export const LEGACY_ANNIVERSARY = 'Anniversary';

const ID_RE = /^[A-Za-z0-9-]{1,64}$/;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const line = (v: unknown, max: number) => text(v, max * 2).replace(/\s+/g, ' ').trim().slice(0, max);
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const validId = (v: unknown): v is string => typeof v === 'string' && ID_RE.test(v);
const date = (v: unknown) => (typeof v === 'string' && isValidDate(v) ? v : '');
const isoTime = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v.slice(0, 40) : '');
const nameKey = (name: string) => name.replace(/\s+/g, ' ').trim().toLowerCase();

export function newId(): string {
  return crypto.randomUUID();
}

/** Family, Friends and Work with their starting colors. */
export function defaultTags(): TagDef[] {
  return DEFAULT_TAGS.map((name) => ({ id: newId(), name, color: DEFAULT_TAG_COLORS[name.toLowerCase()] ?? null }));
}

export function emptyData(): AppData {
  return { people: [], tags: defaultTags(), fields: [], dateFields: [], meName: '' };
}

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
  return list(v, MAX_TAGS * 2)
    .flatMap((t) => {
      const tag = typeof t === 'string' ? cleanTag(t) : '';
      if (!tag || seen.has(tag.toLowerCase())) return [];
      seen.add(tag.toLowerCase());
      return [tag];
    })
    .slice(0, MAX_TAGS);
}

function links(v: unknown): PersonLink[] {
  return list(v, MAX_LINKS).flatMap((l) => {
    if (!isObject(l) || !validId(l.personId)) return [];
    const relation = line(l.relation, NAME_MAX);
    return relation ? [{ personId: l.personId, relation }] : [];
  });
}

/** Notes are plain text. A gift idea saved by 0.1.0 keeps its meaning as "Gift idea: …". */
function notes(v: unknown): PersonNote[] {
  const seen = new Set<string>();
  return list(v, MAX_NOTES).flatMap((n) => {
    if (!isObject(n) || !validId(n.id) || seen.has(n.id)) return [];
    const body = text(n.text, NOTE_MAX).trim();
    if (!body) return [];
    seen.add(n.id);
    const textOut = n.kind === 'gift' && !/^gift idea:/i.test(body) ? ('Gift idea: ' + body).slice(0, NOTE_MAX) : body;
    return [{ id: n.id, text: textOut, at: isoTime(n.at) || new Date(0).toISOString() }];
  });
}

function tagDefs(v: unknown): TagDef[] {
  const ids = new Set<string>();
  const names = new Set<string>();
  return list(v, MAX_TAG_DEFS).flatMap((t) => {
    if (!isObject(t) || !validId(t.id) || ids.has(t.id)) return [];
    const name = cleanTag(text(t.name, TAG_MAX * 2));
    if (!name || names.has(name.toLowerCase())) return [];
    ids.add(t.id);
    names.add(name.toLowerCase());
    const color = (TAG_COLOR_KEYS as readonly string[]).includes(t.color as string) ? (t.color as string) : null;
    return [{ id: t.id, name, color }];
  });
}

function fieldDefs(v: unknown): FieldDef[] {
  const ids = new Set<string>();
  const names = new Set<string>();
  return list(v, MAX_FIELD_DEFS).flatMap((f) => {
    if (!isObject(f) || !validId(f.id) || ids.has(f.id)) return [];
    const name = line(f.name, NAME_MAX);
    if (!name || names.has(nameKey(name))) return [];
    ids.add(f.id);
    names.add(nameKey(name));
    return [{ id: f.id, name, isDefault: f.isDefault === true }];
  });
}

/** Finds the definition with this name (ignoring case), or adds one. Used to bring old data forward. */
function defFor(defs: FieldDef[], name: string): FieldDef {
  const found = defs.find((d) => nameKey(d.name) === nameKey(name));
  if (found) return found;
  const made = { id: newId(), name: line(name, NAME_MAX) || 'Field', isDefault: false };
  defs.push(made);
  return made;
}

function personFields(raw: Record<string, unknown>, defs: FieldDef[]): PersonField[] {
  const ids = new Set(defs.map((d) => d.id));
  const seen = new Set<string>();
  const out: PersonField[] = [];
  for (const f of list(raw.fields, MAX_FIELDS)) {
    if (!isObject(f) || !validId(f.fieldId) || !ids.has(f.fieldId) || seen.has(f.fieldId)) continue;
    const value = text(f.value, DETAIL_MAX).trim();
    if (!value) continue;
    seen.add(f.fieldId);
    out.push({ fieldId: f.fieldId, value });
  }
  for (const legacy of LEGACY_FIELDS) {
    const value = text(raw[legacy.key], DETAIL_MAX).trim();
    if (!value) continue;
    const def = defFor(defs, legacy.name);
    if (seen.has(def.id)) continue;
    seen.add(def.id);
    out.push({ fieldId: def.id, value });
  }
  return out.slice(0, MAX_FIELDS);
}

function personDates(raw: Record<string, unknown>, defs: FieldDef[]): PersonDate[] {
  const ids = new Set(defs.map((d) => d.id));
  const seen = new Set<string>();
  const out: PersonDate[] = [];
  const push = (fieldId: string, when: string) => {
    if (!when || seen.has(fieldId)) return;
    seen.add(fieldId);
    out.push({ fieldId, date: when });
  };
  for (const d of list(raw.dates, MAX_DATES)) {
    if (!isObject(d)) continue;
    if (validId(d.fieldId) && ids.has(d.fieldId)) {
      push(d.fieldId, date(d.date));
    } else if (validId(d.id) && !('fieldId' in d)) {
      // 0.1.0 custom dates carried their own label: move each into a custom date with that name.
      const when = date(d.date);
      if (when) push(defFor(defs, line(d.label, NAME_MAX) || 'Date').id, when);
    }
  }
  const anniversary = date(raw.anniversary);
  if (anniversary) push(defFor(defs, LEGACY_ANNIVERSARY).id, anniversary);
  return out.slice(0, MAX_DATES);
}

/**
 * Rebuilds one person from known fields, or null when it can't be used (no id or no name at all).
 * Old fixed fields and dates are moved into `fields` and `dateFields`, adding definitions as needed.
 */
export function sanitizePerson(raw: unknown, defs: { fields: FieldDef[]; dateFields: FieldDef[] } = { fields: [], dateFields: [] }): Person | null {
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
    relationshipToMe: line(raw.relationshipToMe, NAME_MAX),
    fields: personFields(raw, defs.fields),
    birthday: date(raw.birthday),
    dates: personDates(raw, defs.dateFields),
    cadence,
    lastCheckIn: lastCheckIn.startsWith('--') ? '' : lastCheckIn,
    links: links(raw.links),
    notes: notes(raw.notes),
    createdAt: isoTime(raw.createdAt) || new Date(0).toISOString(),
  };
}

/**
 * Rebuilds data from known fields only, from anything untrusted (storage or an imported backup).
 * Never copies unknown fields across. Links are made two-way. Data without managed tags (0.1.0)
 * starts with Family, Friends and Work, and every tag a person has gets a managed tag.
 * Returns null if the input isn't usable.
 */
export function sanitizeData(raw: unknown): AppData | null {
  if (!isObject(raw) || !Array.isArray(raw.people)) return null;
  const fields = fieldDefs(raw.fields);
  const dateFields = fieldDefs(raw.dateFields);
  const seen = new Set<string>();
  const people: Person[] = [];
  for (const item of raw.people.slice(0, MAX_PEOPLE)) {
    const person = sanitizePerson(item, { fields, dateFields });
    if (person && !seen.has(person.id)) {
      seen.add(person.id);
      people.push(person);
    }
  }
  const tagList = Array.isArray(raw.tags) ? tagDefs(raw.tags) : defaultTags();
  const known = new Set(tagList.map((t) => t.name.toLowerCase()));
  for (const p of people) {
    for (const t of p.tags) {
      if (!known.has(t.toLowerCase()) && tagList.length < MAX_TAG_DEFS) {
        known.add(t.toLowerCase());
        tagList.push({ id: newId(), name: t, color: null });
      }
    }
  }
  // People's tags follow the managed spelling, and tags that couldn't be managed (over the cap) are dropped.
  const byKey = new Map(tagList.map((t) => [t.name.toLowerCase(), t.name]));
  const cleaned = people.map((p) => ({ ...p, tags: p.tags.flatMap((t) => (byKey.has(t.toLowerCase()) ? [byKey.get(t.toLowerCase())!] : [])) }));
  return {
    people: normalizeLinks(cleaned),
    tags: tagList,
    fields,
    dateFields,
    meName: line(raw.meName, ME_NAME_MAX),
  };
}

/** The settings part of the data, for the settings store. */
export function settingsOf(data: AppData): Settings {
  return { tags: data.tags, fields: data.fields, dateFields: data.dateFields, meName: data.meName };
}
