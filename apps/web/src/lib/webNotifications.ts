import { useEffect, useState, useCallback } from 'react';
import { wsManager } from './wsManager';
import { type WsServerEvent } from '@atrifiles/shared';
import { useAuth } from './auth';

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!isNotificationSupported()) return false;
  try {
    const permission = await Notification.requestPermission();
    return permission === 'granted';
  } catch (err) {
    console.warn('[webNotifications] Permission request error:', err);
    return false;
  }
}

export function showBrowserNotification(
  title: string,
  options?: NotificationOptions & { onClickUrl?: string },
): Notification | null {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return null;
  }

  try {
    const notif = new Notification(title, {
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      ...options,
    });

    if (options?.onClickUrl) {
      notif.onclick = () => {
        window.focus();
        window.location.href = options.onClickUrl!;
        notif.close();
      };
    }

    return notif;
  } catch (err) {
    console.warn('[webNotifications] Failed to display notification:', err);
    return null;
  }
}

/**
 * Global Web Notifications Hook.
 * Listens to real-time events via wsManager and fires native browser notifications.
 */
export function useWebNotifications() {
  const { user, isAuthenticated } = useAuth();
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(getNotificationPermission);
  const [hasPrompted, setHasPrompted] = useState(() => {
    if (typeof window === 'undefined') return true;
    return localStorage.getItem('af_notif_prompted') === 'true';
  });

  const requestPermission = useCallback(async () => {
    const granted = await requestNotificationPermission();
    setPermission(getNotificationPermission());
    if (typeof window !== 'undefined') {
      localStorage.setItem('af_notif_prompted', 'true');
    }
    setHasPrompted(true);
    return granted;
  }, []);

  const dismissPrompt = useCallback(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('af_notif_prompted', 'true');
    }
    setHasPrompted(true);
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !user) return;

    const unsubscribe = wsManager.subscribeGlobal((event: WsServerEvent) => {
      // 1. Incoming Message Notification
      if (event.type === 'message') {
        const msg = event.message;
        if (msg.authorHandle !== user.handle && document.hidden) {
          const isDm = msg.roomSlug?.startsWith('dm_') || msg.roomSlug?.length === 36;
          const title = isDm ? `New DM from @${msg.authorHandle}` : `New message in ${msg.roomSlug || 'Chat'}`;
          showBrowserNotification(title, {
            body: msg.body.slice(0, 100),
            tag: `msg-${msg.id}`,
            onClickUrl: isDm ? `/messages/${msg.roomSlug}` : `/rooms/${msg.roomSlug}`,
          });
        }
      }
    });

    return () => {
      unsubscribe();
    };
  }, [isAuthenticated, user]);

  return {
    isSupported: permission !== 'unsupported',
    permission,
    isGranted: permission === 'granted',
    showPrompt: permission === 'default' && !hasPrompted,
    requestPermission,
    dismissPrompt,
  };
}
