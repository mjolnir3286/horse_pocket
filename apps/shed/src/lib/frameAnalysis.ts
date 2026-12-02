/**
 * Shed's label-specific rule on top of the shared camera checks
 * (@hp/shared: measureFrame, assessFrame, and the rest).
 */
import { SCAN_THRESHOLDS } from '../config/scanThresholds.ts';

export type { ScanIssue } from '@hp/shared';

/** A read worth retrying: few main values found, or many flagged unsure. */
export function isPoorRead(found: number, unsure: number, t: typeof SCAN_THRESHOLDS = SCAN_THRESHOLDS): boolean {
  return found < t.POOR_READ_MIN_FOUND || unsure >= t.POOR_READ_MAX_UNSURE;
}
