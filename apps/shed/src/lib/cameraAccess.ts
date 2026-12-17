/**
 * Whether Shed shows its camera buttons (barcode and label scanning, #260). Camera only: there is no
 * photo-library or camera-app fallback, so without a usable camera the buttons are not shown.
 */
import { useCallback, useEffect, useState } from 'react';

/** Pure: a live camera needs getUserMedia, a secure context, and at least one video input. */
export function cameraAvailable(api: { getUserMedia: boolean; secure: boolean }, devices: readonly { kind: string }[] | null): boolean {
  if (!api.getUserMedia || !api.secure) return false;
  // Before the device list comes back, assume none, so the buttons don't flash in and out.
  return devices !== null && devices.some((d) => d.kind === 'videoinput');
}

const apiState = () => ({
  getUserMedia: typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia,
  secure: typeof window !== 'undefined' && window.isSecureContext,
});

/** The note shown when the camera exists but its permission is blocked. */
export const CAMERA_BLOCKED_NOTE = 'Camera access is off. Allow it for Shed in your settings, then try again.';

export interface CameraAccess {
  /** Show the camera buttons. */
  available: boolean;
  /** The person blocked camera access: show CAMERA_BLOCKED_NOTE. */
  blocked: boolean;
  /** Call on a camera button tap. Resolves false (and shows the note) when the permission is known to be blocked. */
  beforeOpen: () => Promise<boolean>;
  /** The camera reported a problem after opening. */
  report: (problem: 'denied' | 'none' | 'busy' | 'other') => void;
  clearNote: () => void;
}

export function useCameraAccess(): CameraAccess {
  const [devices, setDevices] = useState<readonly { kind: string }[] | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const api = apiState();
    if (!api.getUserMedia || !api.secure || !navigator.mediaDevices.enumerateDevices) return;
    let active = true;
    const check = () =>
      navigator.mediaDevices
        .enumerateDevices()
        .then((list) => {
          if (active) {
            setDevices(list.map((d) => ({ kind: d.kind })));
            setGone(false);
          }
        })
        .catch(() => active && setDevices([]));
    check();
    navigator.mediaDevices.addEventListener?.('devicechange', check);
    return () => {
      active = false;
      navigator.mediaDevices.removeEventListener?.('devicechange', check);
    };
  }, []);

  const beforeOpen = useCallback(async () => {
    try {
      const status = await navigator.permissions?.query({ name: 'camera' as PermissionName });
      if (status?.state === 'denied') {
        setBlocked(true);
        return false;
      }
    } catch {
      // the browser can't say; the camera reports a refusal when it opens
    }
    setBlocked(false);
    return true;
  }, []);

  const report = useCallback((problem: 'denied' | 'none' | 'busy' | 'other') => {
    if (problem === 'denied') setBlocked(true);
    if (problem === 'none') setGone(true);
  }, []);

  return {
    available: !gone && cameraAvailable(apiState(), devices),
    blocked,
    beforeOpen,
    report,
    clearNote: useCallback(() => setBlocked(false), []),
  };
}
