/** Local notifications, following Couch's `services/notifications.ts`. */

export type NotificationSupportState = NotificationPermission | 'unsupported';

export function getNotificationPermission(): NotificationSupportState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestAlertNotificationPermission(): Promise<NotificationSupportState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.requestPermission();
}

export async function dispatchLocalAlertNotification(params: {
  title: string;
  body: string;
  tag?: string;
}): Promise<{ deliveredVia: 'service-worker' | 'window-notification' | 'in-app-only' }> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { deliveredVia: 'in-app-only' };
  }
  if (Notification.permission !== 'granted') {
    return { deliveredVia: 'in-app-only' };
  }

  const icon = `${import.meta.env.BASE_URL}icons/icon-192.png`;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && reg.showNotification) {
        await reg.showNotification(params.title, {
          body: params.body,
          icon,
          badge: icon,
          tag: params.tag || 'stall-alert',
          data: { url: import.meta.env.BASE_URL },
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
      tag: params.tag || 'stall-alert',
    });
    return { deliveredVia: 'window-notification' };
  } catch {
    return { deliveredVia: 'in-app-only' };
  }
}
