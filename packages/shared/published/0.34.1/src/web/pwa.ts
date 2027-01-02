/** Registers an app's service worker. `base` is the app's base URL (for example `/horse_pocket/shed/`). */
export async function registerServiceWorker(base: string, options: { dev?: boolean } = {}): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  if (options.dev) return null;
  const root = base.endsWith('/') ? base : `${base}/`;
  try {
    return await navigator.serviceWorker.register(`${root}sw.js`, { scope: root });
  } catch {
    return null;
  }
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document);
}
