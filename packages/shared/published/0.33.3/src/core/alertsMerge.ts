/**
 * Shared deleted-alert tracking and refresh merge (#330). Pure TypeScript, so `node --test` can run it.
 *
 * Apps track the IDs of alerts the user deleted (row trash icon or Clear read) instead of
 * "already alerted" state. On Refresh or an automatic check, `mergeAlerts` builds the new list:
 * deleted IDs stay out, alerts already listed keep their read state, and new ones are added unread.
 */

export interface MergeableAlert {
  id: string;
  read: boolean;
}

export interface MergeAlertsResult<T extends MergeableAlert> {
  /** The merged list: new alerts first (newest candidate first), then the existing ones in their order. */
  alerts: T[];
  /** The candidates that were added by this merge (unread). */
  added: T[];
}

/**
 * Merge check candidates into the current alert list.
 * 1. Candidates whose ID is in `deletedIds` are left out.
 * 2. A candidate already in the list keeps its existing entry and read state.
 * 3. Other candidates are added as unread.
 */
export function mergeAlerts<T extends MergeableAlert>(
  current: readonly T[],
  candidates: readonly T[],
  deletedIds: Iterable<string>,
): MergeAlertsResult<T> {
  const deleted = new Set(deletedIds);
  const listed = new Set(current.map((a) => a.id));
  const added: T[] = [];
  for (const candidate of candidates) {
    if (deleted.has(candidate.id) || listed.has(candidate.id)) continue;
    listed.add(candidate.id);
    added.push({ ...candidate, read: false });
  }
  return { alerts: [...added, ...current], added };
}

/** Adds IDs to the deleted set (no duplicates). */
export function addDeletedAlertIds(deletedIds: readonly string[], ids: Iterable<string>): string[] {
  const out = [...deletedIds];
  const seen = new Set(out);
  for (const id of ids) {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/** Rebuilds a saved or imported deleted-ID list, keeping only non-empty strings, without duplicates. */
export function sanitizeDeletedAlertIds(raw: unknown, maxLength = 200): string[] {
  if (!Array.isArray(raw)) return [];
  return addDeletedAlertIds([], raw.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= maxLength));
}
