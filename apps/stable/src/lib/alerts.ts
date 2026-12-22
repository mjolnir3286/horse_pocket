/**
 * Stable's alerts: birthdays, anniversaries, custom dates and check-ins coming up within the alerts
 * range (or overdue), merged into the shared Alerts sheet list with `mergeAlerts` (deleted alerts
 * stay out, listed ones keep their read state, new ones are unread). Pure TypeScript, so `node --test` can run it.
 */
import { checkInDue, daysBetween, fullName, upcomingFor, ymd, type Person, type Upcoming, type UpcomingKind } from './people.ts';

/** An alert row. Kept in the `alert_items` store, out of backups. */
export interface StableAlert {
  /** `<person id>|<kind>|<date id or ->|<YYYY-MM-DD>` */
  id: string;
  personId: string;
  kind: UpcomingKind;
  dateId: string;
  /** The occurrence or due day, `YYYY-MM-DD`. */
  on: string;
  read: boolean;
  createdAt: string;
}

export function alertId(u: Pick<Upcoming, 'personId' | 'kind' | 'dateId' | 'on'>): string {
  return [u.personId, u.kind, u.dateId ?? '-', u.on].join('|');
}

/** Alert candidates for everything due by `windowEnd` (ms), soonest first. Overdue check-ins are included. */
export function alertCandidates(people: readonly Person[], now: Date, windowEnd: number): StableAlert[] {
  const end = ymd(new Date(windowEnd));
  const createdAt = now.toISOString();
  return people
    .flatMap((p) => upcomingFor(p, now))
    .filter((u) => u.on <= end)
    .sort((a, b) => a.on.localeCompare(b.on))
    .map((u) => ({ id: alertId(u), personId: u.personId, kind: u.kind, dateId: u.dateId ?? '', on: u.on, read: false, createdAt }));
}

/** True while an alert still points at something real: the person, date and occurrence still exist and aren't past. */
export function alertStillValid(alert: StableAlert, people: readonly Person[], now: Date): boolean {
  const person = people.find((p) => p.id === alert.personId);
  if (!person) return false;
  if (alert.kind === 'checkin') return checkInDue(person) === alert.on;
  if (daysBetween(ymd(now), alert.on) < 0) return false;
  return upcomingFor(person, now).some((u) => alertId(u) === alert.id);
}

export function pruneAlertItems(items: readonly StableAlert[], people: readonly Person[], now: Date): StableAlert[] {
  return items.filter((a) => alertStillValid(a, people, now));
}

/** Deleted alert ids worth remembering: those that could still come back. */
export function pruneDeletedAlertIds(ids: readonly string[], people: readonly Person[], now: Date): string[] {
  const live = new Set(people.flatMap((p) => upcomingFor(p, now)).map(alertId));
  return ids.filter((id) => live.has(id));
}

const KIND_TEXT: Record<UpcomingKind, string> = { birthday: 'birthday', anniversary: 'anniversary', date: '', checkin: 'check-in' };

/** The row title, such as "Sam Lee's birthday" or "Check in with Sam Lee". */
export function alertTitle(alert: StableAlert, people: readonly Person[]): string {
  const person = people.find((p) => p.id === alert.personId);
  const name = person ? fullName(person) : '';
  if (alert.kind === 'checkin') return 'Check in with ' + name;
  if (alert.kind === 'date') {
    const label = person?.dates.find((d) => d.id === alert.dateId)?.label || 'Date';
    return name + ': ' + label;
  }
  return name + "'s " + KIND_TEXT[alert.kind];
}

/** The notification or toast text for new alerts. */
export function alertBody(titles: readonly string[]): string {
  if (titles.length === 0) return '';
  if (titles.length === 1) return titles[0] + '.';
  return titles[0] + ' and ' + (titles.length - 1) + ' more.';
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const KINDS: readonly UpcomingKind[] = ['birthday', 'anniversary', 'date', 'checkin'];
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Rebuilds alert rows from storage, dropping anything malformed. */
export function sanitizeAlertItems(raw: unknown): StableAlert[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.flatMap((item) => {
    if (!isObject(item) || typeof item.personId !== 'string' || !KINDS.includes(item.kind as UpcomingKind)) return [];
    if (typeof item.on !== 'string' || !DAY_RE.test(item.on)) return [];
    const dateId = typeof item.dateId === 'string' ? item.dateId : '';
    const id = alertId({ personId: item.personId, kind: item.kind as UpcomingKind, dateId: dateId || undefined, on: item.on });
    if (item.id !== id || seen.has(id)) return [];
    seen.add(id);
    return [{ id, personId: item.personId, kind: item.kind as UpcomingKind, dateId, on: item.on, read: item.read === true, createdAt: typeof item.createdAt === 'string' ? item.createdAt.slice(0, 40) : '' }];
  });
}
