/** Small helpers several apps had their own copies of (0.20.0). Pure, so `node --test` can run them. */

/** A new random id for a saved record: a UUID where the browser has `crypto.randomUUID`. */
export function newId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** The local calendar day as YYYY-MM-DD (not UTC, so late-night entries land on the right day). */
export function localDayKey(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
