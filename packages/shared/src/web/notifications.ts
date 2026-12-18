/**
 * Local notifications (#330), shared by the apps with alerts. Consolidated from Couch's and
 * Stall's `services/notifications.ts`. Each app passes its own icon and the page a tapped
 * notification opens.
 */

export type NotificationSupportState = NotificationPermission | 'unsupported';

export function getNotificationPermission(): NotificationSupportState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationSupportState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.requestPermission();
}

export interface LocalNotificationParams {
  title: string;
  body: string;
  tag?: string;
  /** Icon URL, under the app's base URL (for example `${BASE_PATH}icons/icon-192.png`). */
  icon: string;
  /** Page opened when the notification is tapped (the app's base URL, optionally with a tab). */
  url: string;
}

export async function dispatchLocalNotification(
  params: LocalNotificationParams,
): Promise<{ deliveredVia: 'service-worker' | 'window-notification' | 'in-app-only' }> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { deliveredVia: 'in-app-only' };
  }
  if (Notification.permission !== 'granted') {
    return { deliveredVia: 'in-app-only' };
  }

  const icon = params.icon;
  const tag = params.tag || 'horse-pocket-alert';

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && reg.showNotification) {
        await reg.showNotification(params.title, {
          body: params.body,
          icon,
          badge: icon,
          tag,
          data: { url: params.url },
        });
        return { deliveredVia: 'service-worker' };
      }
    }
  } catch {
    // Fall back to direct Notification API
  }

  try {
    new Notification(params.title, {
      body: params.body,
      icon,
      tag,
    });
    return { deliveredVia: 'window-notification' };
  } catch {
    return { deliveredVia: 'in-app-only' };
  }
}
