/**
 * Stable's people: the data shape, relationship labels and their reciprocals, dates and check-ins,
 * search and tag filters. Pure TypeScript with no React or `@hp/shared` runtime imports, so `node --test` can run it.
 */

/** Tags every new Stable starts with. They can be renamed, recolored or deleted like any other tag. */
export const DEFAULT_TAGS = ['Family', 'Friends', 'Work'] as const;

/** Tag colors: the avatar palette keys, so tags and avatars share one set of pastels. */
export const TAG_COLOR_KEYS = ['mint', 'lavender', 'sky', 'peach', 'rose', 'butter'] as const;

/** Starting colors for the default tags. */
export const DEFAULT_TAG_COLORS: Readonly<Record<string, string>> = { family: 'rose', friends: 'sky', work: 'butter' };

/** A tag the user manages from Tags: people keep the tag's name, so a rename updates everyone who has it. */
export interface TagDef {
  id: string;
  name: string;
  /** One of TAG_COLOR_KEYS, or null for no color. */
  color: string | null;
}

/** A custom field or custom date the user manages. Defaults show on every person's form. */
export interface FieldDef {
  id: string;
  name: string;
  isDefault: boolean;
}

export type Cadence = 'none' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
export const CADENCES: readonly { key: Cadence; label: string }[] = [
  { key: 'none', label: 'None' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'quarterly', label: 'Quarterly' },
  { key: 'yearly', label: 'Yearly' },
];

export type ContactLabel = 'Mobile' | 'Home' | 'Work' | 'Other';
export const CONTACT_LABELS: readonly ContactLabel[] = ['Mobile', 'Home', 'Work', 'Other'];

export interface ContactValue {
  label: ContactLabel;
  value: string;
}

/** A person's value for one custom field. */
export interface PersonField {
  fieldId: string;
  value: string;
}

/** A person's value for one custom date. */
export interface PersonDate {
  fieldId: string;
  /** `YYYY-MM-DD`, or `--MM-DD` when the year isn't known. */
  date: string;
}

export interface PersonLink {
  personId: string;
  /** How the other person relates to this one, such as "Sister" read as "<other> is this person's Sister". */
  relation: string;
}

export interface PersonNote {
  id: string;
  text: string;
  /** ISO time the note was written. */
  at: string;
}

export interface Person {
  id: string;
  first: string;
  last: string;
  /** Short title line, such as "Brother-in-law" or "College roommate". */
  role: string;
  /** Tag names (see TagDef). */
  tags: string[];
  /** Avatar color key (see AVATAR_COLORS). */
  color: string;
  phones: ContactValue[];
  emails: ContactValue[];
  address: string;
  /** How this person relates to the user, such as "Wife" or "Coworker". Labels their line to Me in the graph. */
  relationshipToMe: string;
  fields: PersonField[];
  birthday: string;
  dates: PersonDate[];
  cadence: Cadence;
  /** `YYYY-MM-DD` or empty. */
  lastCheckIn: string;
  links: PersonLink[];
  notes: PersonNote[];
  /** ISO time the person was added. */
  createdAt: string;
}

/** The id of the user's own node in the Connections graph. Never a person id (person ids have no underscores). */
export const ME_ID = '__me__';

/** The user's name in the graph: their own name when set, otherwise "Me". */
export function meLabel(name: string): string {
  return name.trim() || 'Me';
}

export const AVATAR_COLORS: readonly { value: string; label: string }[] = [
  { value: 'mint', label: 'Mint' },
  { value: 'lavender', label: 'Lavender' },
  { value: 'sky', label: 'Sky' },
  { value: 'peach', label: 'Peach' },
  { value: 'rose', label: 'Rose' },
  { value: 'butter', label: 'Butter' },
];

/**
 * Relationship labels with their reciprocal. Linking A to B as "Parent" (B is A's Parent) gives
 * B the link to A as "Child". A custom label is its own reciprocal.
 */
export const RELATIONS: readonly { label: string; reciprocal: string }[] = [
  { label: 'Spouse', reciprocal: 'Spouse' },
  { label: 'Partner', reciprocal: 'Partner' },
  { label: 'Parent', reciprocal: 'Child' },
  { label: 'Child', reciprocal: 'Parent' },
  { label: 'Sibling', reciprocal: 'Sibling' },
  { label: 'Grandparent', reciprocal: 'Grandchild' },
  { label: 'Grandchild', reciprocal: 'Grandparent' },
  { label: 'Relative', reciprocal: 'Relative' },
  { label: 'Friend', reciprocal: 'Friend' },
  { label: 'Coworker', reciprocal: 'Coworker' },
  { label: 'Manager', reciprocal: 'Report' },
  { label: 'Report', reciprocal: 'Manager' },
  { label: 'Mentor', reciprocal: 'Mentee' },
  { label: 'Mentee', reciprocal: 'Mentor' },
  { label: 'Neighbor', reciprocal: 'Neighbor' },
  { label: 'Introduced by', reciprocal: 'Introduced' },
  { label: 'Introduced', reciprocal: 'Introduced by' },
];

export function reciprocalOf(relation: string): string {
  const known = RELATIONS.find((r) => r.label.toLowerCase() === relation.trim().toLowerCase());
  return known ? known.reciprocal : relation.trim();
}

export const MAX_PEOPLE = 5000;
export const NAME_MAX = 80;
export const ROLE_MAX = 80;
export const TAG_MAX = 30;
export const MAX_TAGS = 20;
export const FIELD_MAX = 300;
export const DETAIL_MAX = 1000;
export const NOTE_MAX = 4000;
export const MAX_NOTES = 500;
export const MAX_CONTACTS = 10;
export const MAX_DATES = 20;
export const MAX_FIELDS = 50;
export const MAX_FIELD_DEFS = 100;
export const MAX_TAG_DEFS = 100;
export const MAX_LINKS = 200;

export function fullName(p: Pick<Person, 'first' | 'last'>): string {
  return [p.first, p.last].filter(Boolean).join(' ');
}

export function initials(p: Pick<Person, 'first' | 'last'>): string {
  const a = [...p.first.trim()][0] ?? '';
  const b = [...p.last.trim()][0] ?? '';
  return (a + b).toUpperCase() || '?';
}

export function blankPerson(id: string, now: Date, color = 'mint'): Person {
  return {
    id,
    first: '',
    last: '',
    role: '',
    tags: [],
    color,
    phones: [],
    emails: [],
    address: '',
    relationshipToMe: '',
    fields: [],
    birthday: '',
    dates: [],
    cadence: 'none',
    lastCheckIn: '',
    links: [],
    notes: [],
    createdAt: now.toISOString(),
  };
}

/** The next avatar color, rotating so new people don't all look the same. */
export function nextColor(people: readonly Person[]): string {
  return AVATAR_COLORS[people.length % AVATAR_COLORS.length].value;
}

// ---------- Tags ----------

/** Tag names in the order the user manages them, then any tag a person has that isn't managed yet. */
export function allTags(defs: readonly TagDef[], people: readonly Person[] = []): string[] {
  const seen = new Set<string>(defs.map((t) => t.name.toLowerCase()));
  const extra: string[] = [];
  for (const p of people) {
    for (const t of p.tags) {
      const key = t.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        extra.push(t);
      }
    }
  }
  return [...defs.map((t) => t.name), ...extra.sort((a, b) => a.localeCompare(b))];
}

/** The tag definition with this name, ignoring case. */
export function tagDef(defs: readonly TagDef[], name: string): TagDef | undefined {
  const key = name.toLowerCase();
  return defs.find((t) => t.name.toLowerCase() === key);
}

/** Renames a tag on everyone who has it. */
export function renameTagOnPeople(people: readonly Person[], from: string, to: string): Person[] {
  const key = from.toLowerCase();
  return people.map((p) => (p.tags.some((t) => t.toLowerCase() === key) ? { ...p, tags: p.tags.map((t) => (t.toLowerCase() === key ? to : t)) } : p));
}

/** Removes a tag from everyone who has it. */
export function removeTagFromPeople(people: readonly Person[], name: string): Person[] {
  const key = name.toLowerCase();
  return people.map((p) => (p.tags.some((t) => t.toLowerCase() === key) ? { ...p, tags: p.tags.filter((t) => t.toLowerCase() !== key) } : p));
}

/** How many people have each tag, by lowercase name. */
export function tagCounts(people: readonly Person[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const p of people) for (const t of p.tags) out.set(t.toLowerCase(), (out.get(t.toLowerCase()) ?? 0) + 1);
  return out;
}

// ---------- Custom fields and dates ----------

/** The custom fields (or dates) a person's form shows: every default, then the person's other ones, in managed order. */
export function fieldsToShow(defs: readonly FieldDef[], used: readonly { fieldId: string }[]): FieldDef[] {
  const ids = new Set(used.map((u) => u.fieldId));
  return defs.filter((d) => d.isDefault || ids.has(d.id));
}

/** How many people use each custom field (or date), by id. */
export function fieldCounts(people: readonly Person[], key: 'fields' | 'dates'): Map<string, number> {
  const out = new Map<string, number>();
  for (const p of people) for (const f of p[key]) out.set(f.fieldId, (out.get(f.fieldId) ?? 0) + 1);
  return out;
}

/** Removes a custom field (or date) from everyone. */
export function removeFieldFromPeople(people: readonly Person[], key: 'fields' | 'dates', fieldId: string): Person[] {
  return people.map((p) => {
    const list = p[key] as readonly { fieldId: string }[];
    return list.some((f) => f.fieldId === fieldId) ? { ...p, [key]: list.filter((f) => f.fieldId !== fieldId) } : p;
  });
}

/** Labels used to look up custom field and date names. */
export interface FieldNames {
  fields: readonly FieldDef[];
  dateFields: readonly FieldDef[];
}

const nameOf = (defs: readonly FieldDef[], id: string) => defs.find((d) => d.id === id)?.name ?? '';

/** Cleans one tag: trimmed, single spaces, capped. Empty when unusable. */
export function cleanTag(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, TAG_MAX);
}

export function hasTag(p: Pick<Person, 'tags'>, tag: string): boolean {
  const key = tag.toLowerCase();
  return p.tags.some((t) => t.toLowerCase() === key);
}

/** Tag filter: '' means All. People with several tags show under each of them. */
export function matchesTag(p: Pick<Person, 'tags'>, tag: string): boolean {
  return tag === '' || hasTag(p, tag);
}

/**
 * Search over name, title, tags, details, relationship to the user, custom fields (names and values),
 * custom date names and notes. Every word must match somewhere.
 */
export function matchesQuery(p: Person, query: string, names: FieldNames = { fields: [], dateFields: [] }): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = [
    p.first,
    p.last,
    p.role,
    ...p.tags,
    ...p.phones.map((c) => c.value),
    ...p.emails.map((c) => c.value),
    p.address,
    p.relationshipToMe,
    ...p.fields.flatMap((f) => [nameOf(names.fields, f.fieldId), f.value]),
    ...p.dates.map((d) => nameOf(names.dateFields, d.fieldId)),
    ...p.notes.map((n) => n.text),
  ]
    .join('\n')
    .toLowerCase();
  return words.every((w) => hay.includes(w));
}

export function sortPeople(people: readonly Person[]): Person[] {
  return [...people].sort(
    (a, b) => a.first.localeCompare(b.first, undefined, { sensitivity: 'base' }) || a.last.localeCompare(b.last, undefined, { sensitivity: 'base' })
  );
}

// ---------- Links (always both ways) ----------

/** Links `a` to `b`, where b is a's `relation`, and adds the reciprocal on b. Replaces any link between them. */
export function linkPeople(people: readonly Person[], aId: string, bId: string, relation: string): Person[] {
  const label = relation.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  if (aId === bId || !label) return [...people];
  if (!people.some((p) => p.id === aId) || !people.some((p) => p.id === bId)) return [...people];
  const back = reciprocalOf(label) || label;
  return people.map((p) => {
    if (p.id === aId) return { ...p, links: [...p.links.filter((l) => l.personId !== bId), { personId: bId, relation: label }] };
    if (p.id === bId) return { ...p, links: [...p.links.filter((l) => l.personId !== aId), { personId: aId, relation: back }] };
    return p;
  });
}

/** Removes the link between two people, on both sides. */
export function unlinkPeople(people: readonly Person[], aId: string, bId: string): Person[] {
  return people.map((p) => {
    if (p.id === aId) return { ...p, links: p.links.filter((l) => l.personId !== bId) };
    if (p.id === bId) return { ...p, links: p.links.filter((l) => l.personId !== aId) };
    return p;
  });
}

/**
 * Sets a person's links to `wanted` (from the Edit person form), keeping both sides in sync: links
 * no longer wanted are removed on both people, and new or relabeled links get the reciprocal on the
 * other person. Links that didn't change are left exactly as they were.
 */
export function setLinks(people: readonly Person[], personId: string, wanted: readonly PersonLink[]): Person[] {
  const me = people.find((p) => p.id === personId);
  if (!me) return [...people];
  let out = [...people];
  const wantedIds = new Set(wanted.map((l) => l.personId));
  for (const l of me.links) if (!wantedIds.has(l.personId)) out = unlinkPeople(out, personId, l.personId);
  for (const l of wanted) {
    const had = me.links.find((x) => x.personId === l.personId);
    if (!had || had.relation !== l.relation.replace(/\s+/g, ' ').trim()) out = linkPeople(out, personId, l.personId, l.relation);
  }
  return out;
}

/** Removes a person and every link to them. */
export function removePerson(people: readonly Person[], id: string): Person[] {
  return people.filter((p) => p.id !== id).map((p) => (p.links.some((l) => l.personId === id) ? { ...p, links: p.links.filter((l) => l.personId !== id) } : p));
}

/** Puts a removed person back, with the links on the other side that still have someone to point at. */
export function restorePerson(people: readonly Person[], person: Person, index: number): Person[] {
  if (people.some((p) => p.id === person.id)) return [...people];
  const ids = new Set(people.map((p) => p.id));
  const kept = { ...person, links: person.links.filter((l) => ids.has(l.personId)) };
  const out = people.map((p) => {
    const link = kept.links.find((l) => l.personId === p.id);
    if (!link) return p;
    return { ...p, links: [...p.links.filter((l) => l.personId !== person.id), { personId: person.id, relation: reciprocalOf(link.relation) || link.relation }] };
  });
  out.splice(Math.max(0, Math.min(index, out.length)), 0, kept);
  return out;
}

/**
 * Makes every link two-way and drops links to people who are gone, to themselves, or repeated.
 * A one-sided link (from an old or hand-edited backup) gets its reciprocal.
 */
export function normalizeLinks(people: readonly Person[]): Person[] {
  const ids = new Set(people.map((p) => p.id));
  const cleaned = people.map((p) => {
    const seen = new Set<string>();
    return {
      ...p,
      links: p.links.filter((l) => {
        if (!ids.has(l.personId) || l.personId === p.id || seen.has(l.personId)) return false;
        seen.add(l.personId);
        return true;
      }),
    };
  });
  const byId = new Map(cleaned.map((p) => [p.id, p]));
  for (const p of cleaned) {
    for (const l of p.links) {
      const other = byId.get(l.personId);
      if (other && !other.links.some((x) => x.personId === p.id)) {
        other.links = [...other.links, { personId: p.id, relation: reciprocalOf(l.relation) || l.relation }];
      }
    }
  }
  return cleaned;
}

/** Every link once, as an undirected edge. */
export function edges(people: readonly Person[]): { a: string; b: string; label: string }[] {
  const out: { a: string; b: string; label: string }[] = [];
  const ids = new Set(people.map((p) => p.id));
  for (const p of people) {
    for (const l of p.links) {
      if (ids.has(l.personId) && p.id < l.personId) out.push({ a: p.id, b: l.personId, label: l.relation });
    }
  }
  return out;
}

// ---------- Dates ----------

const FULL_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const NO_YEAR_RE = /^--(\d{2})-(\d{2})$/;

function daysIn(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** True for `YYYY-MM-DD` or `--MM-DD` with a real month and day. Feb 29 is allowed without a year. */
export function isValidDate(value: string): boolean {
  const full = FULL_DATE_RE.exec(value);
  if (full) {
    const y = Number(full[1]);
    const m = Number(full[2]);
    const d = Number(full[3]);
    return y >= 1000 && m >= 1 && m <= 12 && d >= 1 && d <= daysIn(y, m);
  }
  const partial = NO_YEAR_RE.exec(value);
  if (partial) {
    const m = Number(partial[1]);
    const d = Number(partial[2]);
    return m >= 1 && m <= 12 && d >= 1 && d <= daysIn(2000, m);
  }
  return false;
}

export function dateParts(value: string): { year: number | null; month: number; day: number } | null {
  if (!isValidDate(value)) return null;
  const full = FULL_DATE_RE.exec(value);
  if (full) return { year: Number(full[1]), month: Number(full[2]), day: Number(full[3]) };
  const partial = NO_YEAR_RE.exec(value)!;
  return { year: null, month: Number(partial[1]), day: Number(partial[2]) };
}

const pad = (n: number) => String(n).padStart(2, '0');

export function ymd(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function makeDate(year: number | null, month: number, day: number): string {
  return year === null ? `--${pad(month)}-${pad(day)}` : `${year}-${pad(month)}-${pad(day)}`;
}

/** Local midnight of a `YYYY-MM-DD` day. */
export function dayStart(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Whole days from `from` to `to` (both `YYYY-MM-DD`). */
export function daysBetween(from: string, to: string): number {
  return Math.round((dayStart(to).getTime() - dayStart(from).getTime()) / 86_400_000);
}

/** The next yearly occurrence of a date on or after today, as `YYYY-MM-DD`. Feb 29 falls on Feb 28 in other years. */
export function nextOccurrence(value: string, today: Date): string | null {
  const parts = dateParts(value);
  if (!parts) return null;
  const todayStr = ymd(today);
  for (let year = today.getFullYear(); year <= today.getFullYear() + 1; year++) {
    const day = Math.min(parts.day, daysIn(year, parts.month));
    const candidate = makeDate(year, parts.month, day);
    if (candidate >= todayStr) return candidate;
  }
  return null;
}

/** How many years the date marks on its next occurrence (age turning, years married), when the year is known. */
export function yearsOn(value: string, occurrence: string): number | null {
  const parts = dateParts(value);
  if (!parts || parts.year === null) return null;
  const n = Number(occurrence.slice(0, 4)) - parts.year;
  return n > 0 ? n : null;
}

function addMonths(value: string, months: number): string {
  const [y, m, d] = value.split('-').map(Number);
  const total = y * 12 + (m - 1) + months;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  return makeDate(year, month, Math.min(d, daysIn(year, month)));
}

/** When the next check-in is due, or null with no cadence. Never checked in means due on the day the person was added. */
export function checkInDue(p: Pick<Person, 'cadence' | 'lastCheckIn' | 'createdAt'>): string | null {
  if (p.cadence === 'none') return null;
  const created = new Date(p.createdAt);
  if (!p.lastCheckIn || !isValidDate(p.lastCheckIn) || !FULL_DATE_RE.test(p.lastCheckIn)) {
    return Number.isNaN(created.getTime()) ? null : ymd(created);
  }
  switch (p.cadence) {
    case 'weekly': {
      const d = dayStart(p.lastCheckIn);
      d.setDate(d.getDate() + 7);
      return ymd(d);
    }
    case 'monthly':
      return addMonths(p.lastCheckIn, 1);
    case 'quarterly':
      return addMonths(p.lastCheckIn, 3);
    case 'yearly':
      return addMonths(p.lastCheckIn, 12);
  }
}

export type UpcomingKind = 'birthday' | 'date' | 'checkin';

export interface Upcoming {
  personId: string;
  kind: UpcomingKind;
  /** The custom date's field id, for kind 'date'. */
  dateId?: string;
  label: string;
  /** `YYYY-MM-DD` of the occurrence, or the check-in due day (may be in the past when overdue). */
  on: string;
}

/** A person's birthday, custom dates and check-in, each at its next occurrence, soonest first. */
export function upcomingFor(p: Person, today: Date, dateFields: readonly FieldDef[] = []): Upcoming[] {
  const out: Upcoming[] = [];
  const add = (kind: UpcomingKind, label: string, value: string, dateId?: string) => {
    const on = nextOccurrence(value, today);
    if (on) out.push({ personId: p.id, kind, label, on, ...(dateId ? { dateId } : {}) });
  };
  if (p.birthday) add('birthday', 'Birthday', p.birthday);
  for (const d of p.dates) add('date', nameOf(dateFields, d.fieldId) || 'Date', d.date, d.fieldId);
  const due = checkInDue(p);
  if (due) out.push({ personId: p.id, kind: 'checkin', label: 'Check-in', on: due });
  return out.sort((a, b) => a.on.localeCompare(b.on));
}

/** Everything due within `days` of today (overdue check-ins included), soonest first. */
export function upcomingWithin(people: readonly Person[], today: Date, days: number, dateFields: readonly FieldDef[] = []): Upcoming[] {
  const todayStr = ymd(today);
  return people
    .flatMap((p) => upcomingFor(p, today, dateFields))
    .filter((u) => daysBetween(todayStr, u.on) <= days)
    .sort((a, b) => a.on.localeCompare(b.on));
}

/** Short "Today", "Tomorrow", "In 5 days", "3 days overdue" text. */
export function whenText(on: string, today: Date, kind?: UpcomingKind): string {
  const n = daysBetween(ymd(today), on);
  if (n < 0) return kind === 'checkin' ? `${-n} day${n === -1 ? '' : 's'} overdue` : 'Past';
  if (n === 0) return kind === 'checkin' ? 'Due today' : 'Today';
  if (n === 1) return 'Tomorrow';
  return `In ${n} days`;
}

/** The pill text for a person's card: their soonest item within 14 days, if any. */
export function cardPill(p: Person, today: Date, dateFields: readonly FieldDef[] = []): { text: string; due: boolean } | null {
  const next = upcomingFor(p, today, dateFields).find((u) => daysBetween(ymd(today), u.on) <= 14);
  if (!next) return null;
  const when = whenText(next.on, today, next.kind);
  return { text: `${next.label} · ${when}`, due: daysBetween(ymd(today), next.on) <= 0 };
}

/** A date for display: "Mar 4, 1990" or "Mar 4" without a year. */
export function formatDate(value: string): string {
  const parts = dateParts(value);
  if (!parts) return value;
  const d = new Date(parts.year ?? 2000, parts.month - 1, parts.day);
  return d.toLocaleDateString(undefined, parts.year === null ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
}
