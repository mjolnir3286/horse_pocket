/**
 * Stable's people: the data shape, relationship labels and their reciprocals, dates and check-ins,
 * search and tag filters. Pure TypeScript with no React or `@hp/shared` runtime imports, so `node --test` can run it.
 */

export const DEFAULT_TAGS = ['Family', 'Friends', 'Work'] as const;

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

export interface CustomDate {
  id: string;
  label: string;
  /** `YYYY-MM-DD`, or `--MM-DD` when the year isn't known. */
  date: string;
}

export interface PersonLink {
  personId: string;
  /** How the other person relates to this one, such as "Sister" read as "<other> is this person's Sister". */
  relation: string;
}

export type NoteKind = 'note' | 'gift';

export interface PersonNote {
  id: string;
  kind: NoteKind;
  text: string;
  /** ISO time the note was written. */
  at: string;
}

export interface Person {
  id: string;
  first: string;
  last: string;
  /** Short role or relationship line, such as "Brother-in-law". */
  role: string;
  tags: string[];
  /** Avatar color key (see AVATAR_COLORS). */
  color: string;
  phones: ContactValue[];
  emails: ContactValue[];
  address: string;
  workplace: string;
  favorites: string;
  sizes: string;
  dietary: string;
  birthday: string;
  anniversary: string;
  dates: CustomDate[];
  cadence: Cadence;
  /** `YYYY-MM-DD` or empty. */
  lastCheckIn: string;
  links: PersonLink[];
  notes: PersonNote[];
  /** ISO time the person was added. */
  createdAt: string;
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
    workplace: '',
    favorites: '',
    sizes: '',
    dietary: '',
    birthday: '',
    anniversary: '',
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

/** Family, Friends, Work, then every other tag in use, sorted. */
export function allTags(people: readonly Person[]): string[] {
  const seen = new Set<string>(DEFAULT_TAGS.map((t) => t.toLowerCase()));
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
  return [...DEFAULT_TAGS, ...extra.sort((a, b) => a.localeCompare(b))];
}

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

/** Search over name, role, tags, details, dates labels and notes. Every word must match somewhere. */
export function matchesQuery(p: Person, query: string): boolean {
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
    p.workplace,
    p.favorites,
    p.sizes,
    p.dietary,
    ...p.dates.map((d) => d.label),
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

export type UpcomingKind = 'birthday' | 'anniversary' | 'date' | 'checkin';

export interface Upcoming {
  personId: string;
  kind: UpcomingKind;
  /** The custom date's id, for kind 'date'. */
  dateId?: string;
  label: string;
  /** `YYYY-MM-DD` of the occurrence, or the check-in due day (may be in the past when overdue). */
  on: string;
}

/** A person's dates and check-in, each at its next occurrence, soonest first. */
export function upcomingFor(p: Person, today: Date): Upcoming[] {
  const out: Upcoming[] = [];
  const add = (kind: UpcomingKind, label: string, value: string, dateId?: string) => {
    const on = nextOccurrence(value, today);
    if (on) out.push({ personId: p.id, kind, label, on, ...(dateId ? { dateId } : {}) });
  };
  if (p.birthday) add('birthday', 'Birthday', p.birthday);
  if (p.anniversary) add('anniversary', 'Anniversary', p.anniversary);
  for (const d of p.dates) add('date', d.label || 'Date', d.date, d.id);
  const due = checkInDue(p);
  if (due) out.push({ personId: p.id, kind: 'checkin', label: 'Check-in', on: due });
  return out.sort((a, b) => a.on.localeCompare(b.on));
}

/** Everything due within `days` of today (overdue check-ins included), soonest first. */
export function upcomingWithin(people: readonly Person[], today: Date, days: number): Upcoming[] {
  const todayStr = ymd(today);
  return people
    .flatMap((p) => upcomingFor(p, today))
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
export function cardPill(p: Person, today: Date): { text: string; due: boolean } | null {
  const next = upcomingFor(p, today).find((u) => daysBetween(ymd(today), u.on) <= 14);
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
