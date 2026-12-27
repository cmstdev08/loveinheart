import { Capacitor, registerPlugin } from '@capacitor/core';
import type { BackgroundGeolocationPlugin } from '@capacitor-community/background-geolocation';
import { supabase } from '@/integrations/supabase/client';

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>('BackgroundGeolocation');

let activeWatcherId: string | null = null;
let lastUploadedAt = 0;
const MIN_UPLOAD_INTERVAL_MS = 15_000;

export function isBackgroundWatcherActive(): boolean {
  return activeWatcherId !== null;
}

export async function startBackgroundLocationWatcher(params: {
  coupleId: string;
  userId: string;
  isTemporary?: boolean;
  expiresAt?: string | null;
}): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    return false;
  }

  await stopBackgroundLocationWatcher();

  activeWatcherId = await BackgroundGeolocation.addWatcher(
    {
      backgroundMessage: 'Love In Heart đang chia sẻ vị trí với người thương của bạn.',
      backgroundTitle: 'Đang chia sẻ vị trí nền',
      requestPermissions: true,
      stale: false,
      distanceFilter: 25,
    },
    async (location, error) => {
      if (error) {
        if (error.code === 'NOT_AUTHORIZED') {
          await stopBackgroundLocationWatcher();
        }
        return;
      }

      if (!location) return;

      // Auto-stop if temporary sharing expired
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

      await supabase.from('locations').insert({
        couple_id: params.coupleId,
        user_id: params.userId,
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy ?? null,
        is_temporary: Boolean(params.isTemporary),
        recorded_at: location.time ? new Date(location.time).toISOString() : new Date().toISOString(),
      });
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
