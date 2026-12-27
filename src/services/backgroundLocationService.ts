import { Capacitor, registerPlugin } from '@capacitor/core';
import type { BackgroundGeolocationPlugin } from '@capacitor-community/background-geolocation';
import { supabase } from '@/integrations/supabase/client';
import { showSystemPhoneNotification } from '@/services/notificationService';

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>('BackgroundGeolocation');

let activeWatcherId: string | null = null;
let lastUploadedAt = 0;
let lastSpeedAlertAt = 0;
let lastNotifCheckAt = new Date().toISOString();
const MIN_UPLOAD_INTERVAL_MS = 15_000;
const SPEED_ALERT_COOLDOWN_MS = 60_000;

export function isBackgroundWatcherActive(): boolean {
  return activeWatcherId !== null;
}

export async function startBackgroundLocationWatcher(params: {
  coupleId: string;
  userId: string;
  partnerId?: string;
  displayName?: string;
  isTemporary?: boolean;
  expiresAt?: string | null;
}): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    return false;
  }

  await stopBackgroundLocationWatcher();

  activeWatcherId = await BackgroundGeolocation.addWatcher(
    {
      backgroundMessage: 'Love In Heart đang chia sẻ vị trí & tốc độ với người thương.',
      backgroundTitle: 'Đang chia sẻ vị trí nền',
      requestPermissions: true,
      stale: false,
      distanceFilter: 20,
    },
    async (location, error) => {
      if (error) {
        if (error.code === 'NOT_AUTHORIZED') {
          await stopBackgroundLocationWatcher();
        }
        return;
      }

      if (!location) return;

      if (params.expiresAt && new Date(params.expiresAt).getTime() <= Date.now()) {
        await stopBackgroundLocationWatcher();
        await supabase
          .from('location_sharing_sessions')
          .upsert(
            {
              couple_id: params.coupleId,
              user_id: params.userId,
              is_sharing: false,
              mode: 'off',
              expires_at: null,
            },
            { onConflict: 'couple_id,user_id' }
          );
        return;
      }

      const now = Date.now();
      if (now - lastUploadedAt < MIN_UPLOAD_INTERVAL_MS) return;
      lastUploadedAt = now;

      const speedKmh =
        typeof location.speed === 'number' && location.speed >= 0
          ? Math.round(location.speed * 3.6 * 10) / 10
          : 0;

      await supabase.from('locations').insert({
        couple_id: params.coupleId,
        user_id: params.userId,
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy ?? null,
        speed_kmh: speedKmh,
        is_temporary: Boolean(params.isTemporary),
        recorded_at: location.time ? new Date(location.time).toISOString() : new Date().toISOString(),
      });

      // Check partner-configured speed limit
      if (params.partnerId && speedKmh > 0 && now - lastSpeedAlertAt > SPEED_ALERT_COOLDOWN_MS) {
        const { data: limit } = await supabase
          .from('speed_limits')
          .select('max_speed_kmh, is_enabled')
          .eq('couple_id', params.coupleId)
          .eq('target_user_id', params.userId)
          .maybeSingle();

        if (limit?.is_enabled && speedKmh > limit.max_speed_kmh) {
          lastSpeedAlertAt = now;
          await supabase.from('notifications').insert({
            user_id: params.partnerId,
            couple_id: params.coupleId,
            actor_id: params.userId,
            type: 'speed_alert',
            title: '⚠️ Cảnh báo vượt tốc độ!',
            body: `${params.displayName || 'Người thương'} đang di chuyển ${Math.round(speedKmh)} km/h (vượt ngưỡng ${limit.max_speed_kmh} km/h).`,
            action_url: '/location',
          });
        }
      }

      // Also pull any new unread notifications when iOS wakes the app in background
      const { data: newNotifs } = await supabase
        .from('notifications')
        .select('id, title, body, action_url, created_at')
        .eq('user_id', params.userId)
        .eq('is_read', false)
        .gt('created_at', lastNotifCheckAt)
        .order('created_at', { ascending: true })
        .limit(5);

      if (newNotifs && newNotifs.length > 0) {
        lastNotifCheckAt = newNotifs[newNotifs.length - 1].created_at;
        for (const n of newNotifs) {
          await showSystemPhoneNotification({
            title: n.title,
            body: n.body,
            url: n.action_url,
          });
        }
      }
    }
  );

  return true;
}

export async function stopBackgroundLocationWatcher(): Promise<void> {
  if (!activeWatcherId) return;
  try {
    await BackgroundGeolocation.removeWatcher({ id: activeWatcherId });
  } finally {
    activeWatcherId = null;
  }
}
