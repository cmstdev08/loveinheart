import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { Device } from '@capacitor/device';
import { Geolocation } from '@capacitor/geolocation';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { getDistanceKm } from '@/utils/date';
import {
  isBackgroundWatcherActive,
  startBackgroundLocationWatcher,
} from '@/services/backgroundLocationService';

const AUTO_UPLOAD_INTERVAL_MS = 15_000;
const SPEED_ALERT_COOLDOWN_MS = 60_000;

export function useAutoLocationSync() {
  const { user, profile, partner, couple } = useAuthStore();
  const queryClient = useQueryClient();

  const lastUploadRef = useRef(0);
  const lastAlertRef = useRef(0);
  const prevCoordsRef = useRef<{ lat: number; lng: number; time: number } | null>(null);

  const coupleId = couple?.status === 'active' ? couple.id : undefined;

  useEffect(() => {
    if (!user || !coupleId) return;

    let watchId: number | null = null;
    let nativeInterval: ReturnType<typeof setInterval> | null = null;
    let cancelled = false;

    const pushLocationAndCheckSpeed = async (
      lat: number,
      lng: number,
      accuracy: number | null,
      rawSpeedMs: number | null
    ) => {
      const now = Date.now();
      if (now - lastUploadRef.current < AUTO_UPLOAD_INTERVAL_MS) return;
      lastUploadRef.current = now;

      let speedKmh = 0;
      if (typeof rawSpeedMs === 'number' && rawSpeedMs >= 0) {
        speedKmh = Math.round(rawSpeedMs * 3.6 * 10) / 10;
      } else if (prevCoordsRef.current) {
        const dtHours = (now - prevCoordsRef.current.time) / 3_600_000;
        if (dtHours > 0.0005 && dtHours < 0.1) {
          const distKm = getDistanceKm(
            prevCoordsRef.current.lat,
            prevCoordsRef.current.lng,
            lat,
            lng
          );
          speedKmh = Math.min(250, Math.round((distKm / dtHours) * 10) / 10);
        }
      }

      prevCoordsRef.current = { lat, lng, time: now };

      await supabase.from('locations').insert({
        couple_id: coupleId,
        user_id: user.id,
        latitude: lat,
        longitude: lng,
        accuracy,
        speed_kmh: speedKmh,
        is_temporary: false,
      });

      if (partner && speedKmh > 0 && now - lastAlertRef.current > SPEED_ALERT_COOLDOWN_MS) {
        const { data: limit } = await supabase
          .from('speed_limits')
          .select('max_speed_kmh, is_enabled')
          .eq('couple_id', coupleId)
          .eq('target_user_id', user.id)
          .maybeSingle();

        if (limit?.is_enabled && speedKmh > limit.max_speed_kmh) {
          lastAlertRef.current = now;
          await supabase.from('notifications').insert({
            user_id: partner.id,
            couple_id: coupleId,
            actor_id: user.id,
            type: 'speed_alert',
            title: '⚠️ Cảnh báo vượt tốc độ!',
            body: `${profile?.display_name || 'Người thương'} đang đi ${Math.round(speedKmh)} km/h (ngưỡng ${limit.max_speed_kmh} km/h).`,
            action_url: '/location',
          });
        }
      }

      queryClient.invalidateQueries({ queryKey: ['locations', coupleId] });
    };

    const startAutoTracking = async () => {
      const { data: session } = await supabase
        .from('location_sharing_sessions')
        .select('is_sharing, mode')
        .eq('couple_id', coupleId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (cancelled) return;
      if (session && session.mode === 'off' && !session.is_sharing) {
        return;
      }

      if (!session) {
        await supabase.from('location_sharing_sessions').upsert(
          {
            couple_id: coupleId,
            user_id: user.id,
            is_sharing: true,
            mode: 'continuous',
          },
          { onConflict: 'couple_id,user_id' }
        );
      }

      if (Capacitor.isNativePlatform()) {
        if (!isBackgroundWatcherActive()) {
          await startBackgroundLocationWatcher({
            coupleId,
            userId: user.id,
            partnerId: partner?.id,
            displayName: profile?.display_name,
          });
        }

        const syncNativeSnapshot = async () => {
          try {
            const [pos, bat] = await Promise.all([
              Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000 }),
              Device.getBatteryInfo(),
            ]);
            if (typeof bat.batteryLevel === 'number') {
              await supabase.from('battery_status').upsert(
                {
                  couple_id: coupleId,
                  user_id: user.id,
                  level: Math.round(bat.batteryLevel * 100),
                  is_charging: Boolean(bat.isCharging),
                  is_supported: true,
                  platform: Capacitor.getPlatform(),
                },
                { onConflict: 'couple_id,user_id' }
              );
              queryClient.invalidateQueries({ queryKey: ['battery', coupleId] });
            }
            await pushLocationAndCheckSpeed(
              pos.coords.latitude,
              pos.coords.longitude,
              pos.coords.accuracy ?? null,
              pos.coords.speed ?? null
            );
          } catch {
            // Permission not granted yet or GPS unavailable
          }
        };

        await syncNativeSnapshot();
        nativeInterval = setInterval(syncNativeSnapshot, 30_000);
        return;
      }

      if (!('geolocation' in navigator)) return;

      watchId = navigator.geolocation.watchPosition(
        async (pos) => {
          await pushLocationAndCheckSpeed(
            pos.coords.latitude,
            pos.coords.longitude,
            pos.coords.accuracy ?? null,
            pos.coords.speed ?? null
          );
        },
        () => {},
        {
          enableHighAccuracy: true,
          maximumAge: 5000,
          timeout: 15000,
        }
      );
    };

    startAutoTracking();

    return () => {
      cancelled = true;
      if (nativeInterval) clearInterval(nativeInterval);
      if (watchId !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [user, coupleId, partner?.id, profile?.display_name, queryClient]);
}
