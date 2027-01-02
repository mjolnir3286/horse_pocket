/**
 * Returns the URL only if it is an absolute http(s) link, otherwise null.
 * Use it for every external link and window.open, since some URLs come from feeds,
 * APIs, or imported backups (blocks javascript:, data:, and similar schemes).
 */
export function safeHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 2048) return null;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

/** Joins an app's Vite base (`import.meta.env.BASE_URL`) and a public-folder path. */
export function assetUrl(base: string, path: string): string {
  const root = base.endsWith('/') ? base : `${base}/`;
  return `${root}${path.replace(/^\//, '')}`;
}

/** Absolute URL for an asset, needed inside workers that resolve paths differently. */
export function absoluteAssetUrl(base: string, path: string, origin: string = window.location.href): string {
  return new URL(assetUrl(base, path), origin).href;
}
