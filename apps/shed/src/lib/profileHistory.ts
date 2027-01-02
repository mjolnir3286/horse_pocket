/**
 * Profile history over time. A point is saved when a Profile edit is committed.
 * Pure TypeScript so `node --test` can run it.
 */
import { computeEnergy, type Profile } from './energy.ts';

export interface ProfilePoint {
  id: string;
  /** ISO timestamp of the committed edit. */
  at: string;
  weightKg: number | null;
  /** Daily calorie target at that time, or null when it could not be computed. */
  target: number | null;
}

const MAX_POINTS = 5000;

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const validIso = (v: unknown): string | null => {
  if (typeof v !== 'string') return null;
  const t = new Date(v);
  return Number.isNaN(t.getTime()) ? null : t.toISOString();
};
const fallbackId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export function cleanProfilePoint(v: unknown): ProfilePoint | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const at = validIso(o.at);
  if (!at) return null;
  return {
    id: str(o.id).slice(0, 100) || fallbackId(),
    at,
    weightKg: num(o.weightKg),
    target: num(o.target),
  };
}

export function cleanProfileHistory(raw: unknown): ProfilePoint[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: ProfilePoint[] = [];
  for (const item of raw) {
    const point = cleanProfilePoint(item);
    if (!point || seen.has(point.id)) continue;
    seen.add(point.id);
    out.push(point);
  }
  out.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  return out.slice(-MAX_POINTS);
}

export function pointFromProfile(profile: Profile, newId: () => string, now: Date = new Date()): ProfilePoint {
  const energy = computeEnergy(profile);
  return {
    id: newId(),
    at: now.toISOString(),
    weightKg: profile.weightKg,
    target: energy?.target ?? null,
  };
}

export function profileChanged(a: Profile, b: Profile): boolean {
  return JSON.stringify(a) !== JSON.stringify(b);
}
