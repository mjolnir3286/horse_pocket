/**
 * Text for a tab's number badge (#175 item 2). `null` means no badge: missing, not a number,
 * zero or less. Above 99 shows "99+" so the badge stays small.
 */
export function formatTabBadge(count: number | undefined | null): string | null {
  if (count === undefined || count === null || !Number.isFinite(count)) return null;
  const n = Math.floor(count);
  if (n <= 0) return null;
  return n > 99 ? '99+' : String(n);
}
