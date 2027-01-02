/**
 * Camera and microphone access checks (0.20.0), the pattern Shed uses for its camera: show the feature only
 * when the device has the input, and when the person blocked the permission, keep the button and explain how
 * to allow it.
 */

export type MediaInputKind = 'videoinput' | 'audioinput';

/** Pure: whether a device list holds an input of this kind. */
export function listHasInput(devices: readonly { kind: string }[], kind: MediaInputKind): boolean {
  return devices.some((d) => d.kind === kind);
}

/**
 * Whether the device has a camera (`videoinput`) or microphone (`audioinput`). `null` when the browser can't say;
 * then let `getUserMedia` answer when the feature is used. Nothing is asked of the person.
 */
export async function hasMediaInput(kind: MediaInputKind): Promise<boolean | null> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return false;
  if (typeof window !== 'undefined' && !window.isSecureContext) return false;
  try {
    return listHasInput(await navigator.mediaDevices.enumerateDevices(), kind);
  } catch {
    return null;
  }
}

/** True when the person blocked camera or microphone access for the site. False when allowed, not asked yet, or unknown. */
export async function isPermissionBlocked(name: 'camera' | 'microphone'): Promise<boolean> {
  try {
    const status = await navigator.permissions?.query({ name: name as PermissionName });
    return status?.state === 'denied';
  } catch {
    return false;
  }
}

/** The short note shown when access is blocked, worded like Shed's camera note. */
export function mediaBlockedNote(input: 'Camera' | 'Microphone', appName: string): string {
  return `${input} access is off. Allow it for ${appName} in your settings, then try again.`;
}
