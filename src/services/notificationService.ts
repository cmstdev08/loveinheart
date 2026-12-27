import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { PushNotifications } from '@capacitor/push-notifications';

let permissionRequested = false;

export function getNotificationDiagnostic(): {
  platform: 'native' | 'pwa' | 'web';
  permission: string;
  isIosSafariTab: boolean;
} {
  if (Capacitor.isNativePlatform()) {
    return { platform: 'native', permission: 'native', isIosSafariTab: false };
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true);
  const perm =
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported';

  return {
    platform: isStandalone ? 'pwa' : 'web',
    permission: perm,
    isIosSafariTab: isIos && !isStandalone,
  };
}

export async function requestSystemNotificationPermission(): Promise<boolean> {
  try {
    if (Capacitor.isNativePlatform()) {
      const localPerm = await LocalNotifications.requestPermissions();
      try {
        const pushPerm = await PushNotifications.requestPermissions();
        if (pushPerm.receive === 'granted') {
          await PushNotifications.register();
        }
      } catch {
        // Push capability optional if cert lacks APNs entitlement (e.g. ESign free cert)
      }
      return localPerm.display === 'granted';
    }

    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') return true;
      if (Notification.permission === 'denied') return false;
      const result = await Notification.requestPermission();
      return result === 'granted';
    }
  } catch {
    // Ignore permission errors
  }
  return false;
}

export async function ensureNotificationPermissionOnce(): Promise<void> {
  if (permissionRequested) return;
  permissionRequested = true;
  if (Capacitor.isNativePlatform()) {
    await requestSystemNotificationPermission();
  }
}

export async function showSystemPhoneNotification(params: {
  title: string;
  body: string;
  url?: string | null;
}) {
  const { title, body, url = '/home' } = params;
  try {
    if (Capacitor.isNativePlatform()) {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return;

      await LocalNotifications.schedule({
        notifications: [
          {
            id: Math.floor(Date.now() % 2_000_000_000),
            title,
            body,
            schedule: { at: new Date(Date.now() + 150) },
            extra: { url },
          },
        ],
      });
      return;
    }

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      if ('serviceWorker' in navigator) {
        const reg = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 1000)),
        ]);
        if (reg) {
          await reg.showNotification(title, {
            body,
            icon: '/favicon.svg',
            badge: '/favicon.svg',
            data: { url },
          });
          return;
        }
      }
      new Notification(title, {
        body,
        icon: '/favicon.svg',
      });
    }
  } catch {
    // Fallback handled by in-app toast
  }
}
