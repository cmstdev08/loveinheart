import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Battery, BatteryCharging, Clock, MapPin, Navigation, PauseCircle, Shield } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { supabase } from '@/integrations/supabase/client';
import {
  isBackgroundWatcherActive,
  startBackgroundLocationWatcher,
  stopBackgroundLocationWatcher,
} from '@/services/backgroundLocationService';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { formatRelativeVi, getDistanceKm } from '@/utils/date';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { BatteryStatus, LocationEntry, LocationSharingSession } from '@/types/database';

interface BatteryManagerLike {
  level: number;
  charging: boolean;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

export const LocationPage: React.FC = () => {
  const { user, partner, couple } = useAuthStore();
  const { addToast } = useUiStore();
  const queryClient = useQueryClient();

  const mapRef = useRef<L.Map | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);

  const [batterySupported, setBatterySupported] = useState<boolean>(false);
  const [myBattery, setMyBattery] = useState<{ level: number; charging: boolean } | null>(null);
  const [updatingLoc, setUpdatingLoc] = useState(false);
  const [bgActive, setBgActive] = useState(() => isBackgroundWatcherActive());

  const coupleId = couple?.id;

  const { data: sharingSessions = [] } = useQuery({
    queryKey: ['loc-sessions', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      const { data } = await supabase
        .from('location_sharing_sessions')
        .select('*')
        .eq('couple_id', coupleId!);
      return (data as LocationSharingSession[]) ?? [];
    },
  });

  const { data: locations = [] } = useQuery({
    queryKey: ['locations', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      const { data } = await supabase
        .from('locations')
        .select('*')
        .eq('couple_id', coupleId!)
        .order('recorded_at', { ascending: false })
        .limit(20);
      return (data as LocationEntry[]) ?? [];
    },
  });

  const { data: batteries = [] } = useQuery({
    queryKey: ['battery', coupleId],
    enabled: Boolean(coupleId),
    queryFn: async () => {
      const { data } = await supabase
        .from('battery_status')
        .select('*')
        .eq('couple_id', coupleId!);
      return (data as BatteryStatus[]) ?? [];
    },
  });

  const mySession = sharingSessions.find((s) => s.user_id === user?.id);
  const myLoc = locations.find((l) => l.user_id === user?.id);
  const partnerLoc = locations.find((l) => l.user_id === partner?.id);
  const partnerBattery = batteries.find((b) => b.user_id === partner?.id);

  // Real Battery Status API (only when supported, never fabricated)
  useEffect(() => {
    if (!user || !coupleId) return;
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> };

    if (typeof nav.getBattery !== 'function') {
      setBatterySupported(false);
      supabase
        .from('battery_status')
        .upsert(
          {
            couple_id: coupleId,
            user_id: user.id,
            level: null,
            is_charging: null,
            is_supported: false,
            platform: Capacitor.getPlatform(),
          },
          { onConflict: 'couple_id,user_id' }
        )
        .then(() => {});
      return;
    }

    let manager: BatteryManagerLike | null = null;
    const syncBattery = async () => {
      if (!manager) return;
      const lvl = Math.round(manager.level * 100);
      setBatterySupported(true);
      setMyBattery({ level: lvl, charging: manager.charging });
      await supabase.from('battery_status').upsert(
        {
          couple_id: coupleId,
          user_id: user.id,
          level: lvl,
          is_charging: manager.charging,
          is_supported: true,
          platform: Capacitor.getPlatform(),
        },
        { onConflict: 'couple_id,user_id' }
      );
      queryClient.invalidateQueries({ queryKey: ['battery', coupleId] });
    };

    nav.getBattery().then((b) => {
      manager = b;
      syncBattery();
      b.addEventListener('levelchange', syncBattery);
      b.addEventListener('chargingchange', syncBattery);
    });

    return () => {
      if (manager) {
        manager.removeEventListener('levelchange', syncBattery);
        manager.removeEventListener('chargingchange', syncBattery);
      }
    };
  }, [user, coupleId, queryClient]);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, { zoomControl: false }).setView([21.0285, 105.8542], 12);
    const mapboxToken = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN as string | undefined;
    if (mapboxToken) {
      L.tileLayer(
        `https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/{z}/{x}/{y}?access_token=${mapboxToken}`,
        { attribution: '&copy; Mapbox &copy; OpenStreetMap', tileSize: 512, zoomOffset: -1 }
      ).addTo(map);
    } else {
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);
    }
    markersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update markers when locations change
  useEffect(() => {
    const map = mapRef.current;
    const group = markersRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds: L.LatLngExpression[] = [];

    if (myLoc) {
      L.circleMarker([myLoc.latitude, myLoc.longitude], {
        radius: 9,
        fillColor: '#1b5e3f',
        color: '#ffffff',
        weight: 3,
        fillOpacity: 1,
      })
        .bindPopup('Vị trí của bạn')
        .addTo(group);
      bounds.push([myLoc.latitude, myLoc.longitude]);
    }

    if (partnerLoc) {
      L.circleMarker([partnerLoc.latitude, partnerLoc.longitude], {
        radius: 9,
        fillColor: '#e14b66',
        color: '#ffffff',
        weight: 3,
        fillOpacity: 1,
      })
        .bindPopup(partner?.display_name || 'Người thương')
        .addTo(group);
      bounds.push([partnerLoc.latitude, partnerLoc.longitude]);
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 14);
    } else if (bounds.length === 2) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [45, 45] });
    }
  }, [myLoc, partnerLoc, partner?.display_name]);

  const updateCurrentLocation = async (mode: 'continuous' | 'temporary') => {
    if (!user || !coupleId) return;
    setUpdatingLoc(true);
    try {
      let lat: number;
      let lng: number;
      let accuracy: number | null = null;

      if (Capacitor.isNativePlatform()) {
        const perm = await Geolocation.requestPermissions();
        if (perm.location !== 'granted') {
          throw new Error('Bạn chưa cấp quyền truy cập vị trí.');
        }
        const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
        accuracy = pos.coords.accuracy;
      } else {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 12000,
          });
        });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
        accuracy = pos.coords.accuracy;
      }

      const expiresAt = mode === 'temporary' ? new Date(Date.now() + 3600 * 1000).toISOString() : null;

      await supabase.from('location_sharing_sessions').upsert(
        {
          couple_id: coupleId,
          user_id: user.id,
          is_sharing: true,
          mode,
          expires_at: expiresAt,
        },
        { onConflict: 'couple_id,user_id' }
      );

      await supabase.from('locations').insert({
        couple_id: coupleId,
        user_id: user.id,
        latitude: lat,
        longitude: lng,
        accuracy,
        is_temporary: mode === 'temporary',
      });

      if (Capacitor.isNativePlatform()) {
        const started = await startBackgroundLocationWatcher({
          coupleId,
          userId: user.id,
          isTemporary: mode === 'temporary',
          expiresAt,
        });
        setBgActive(started);
      }

      queryClient.invalidateQueries({ queryKey: ['locations', coupleId] });
      queryClient.invalidateQueries({ queryKey: ['loc-sessions', coupleId] });
      addToast({ title: 'Đã cập nhật vị trí thực tế của bạn', variant: 'success' });
    } catch (err) {
      addToast({
        title: 'Không thể lấy vị trí',
        description: (err as Error).message,
        variant: 'error',
      });
    } finally {
      setUpdatingLoc(false);
    }
  };

  const stopSharing = async () => {
    if (!user || !coupleId) return;
    await stopBackgroundLocationWatcher();
    setBgActive(false);
    await supabase.from('location_sharing_sessions').upsert(
      {
        couple_id: coupleId,
        user_id: user.id,
        is_sharing: false,
        mode: 'off',
        expires_at: null,
      },
      { onConflict: 'couple_id,user_id' }
    );
    if (partner) {
      await supabase.from('notifications').insert({
        user_id: partner.id,
        couple_id: coupleId,
        actor_id: user.id,
        type: 'location_stopped',
        title: 'Chia sẻ vị trí đã tạm dừng',
        body: 'Người ấy vừa tắt chia sẻ vị trí.',
        action_url: '/location',
      });
    }
    queryClient.invalidateQueries({ queryKey: ['loc-sessions', coupleId] });
    addToast({ title: 'Đã tạm dừng chia sẻ vị trí', variant: 'default' });
  };

  const distanceKm =
    myLoc && partnerLoc
      ? getDistanceKm(myLoc.latitude, myLoc.longitude, partnerLoc.latitude, partnerLoc.longitude)
      : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Vị trí & Love Battery</h1>
          <p className="text-xs text-slate-500">
            Chỉ chia sẻ khi bạn đồng ý • Mã hóa & bảo vệ theo cặp đôi
          </p>
        </div>
        {distanceKm !== null && (
          <span className="px-3 py-1 rounded-full bg-[#ebf0ec] text-fern-600 text-xs font-semibold">
            Cách nhau {distanceKm.toFixed(1)} km
          </span>
        )}
      </div>

      {/* Interactive Map */}
      <Card padded={false} className="overflow-hidden">
        <div ref={mapContainerRef} className="h-72 sm:h-80 w-full z-10" />
        <div className="p-3.5 border-t border-[#e8eae6] dark:border-[#232926] flex flex-wrap gap-2 items-center justify-between">
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              loading={updatingLoc}
              onClick={() => updateCurrentLocation('continuous')}
            >
              <Navigation className="h-4 w-4" />
              Cập nhật vị trí
            </Button>
            <Button
              size="sm"
              variant="secondary"
              loading={updatingLoc}
              onClick={() => updateCurrentLocation('temporary')}
            >
              <Clock className="h-4 w-4" />
              Chia sẻ 1 giờ
            </Button>
            {mySession?.is_sharing && (
              <Button size="sm" variant="soft" onClick={stopSharing}>
                <PauseCircle className="h-4 w-4" />
                Tạm dừng
              </Button>
            )}
          </div>
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            <Shield className="h-3.5 w-3.5" />
            {bgActive ? 'Chạy nền iOS/Android đang bật' : 'Opt-in GPS'}
          </span>
        </div>
      </Card>

      {/* Partner & Self Status + Love Battery */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Card className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-fern-600">Bạn</span>
            <MapPin className="h-4 w-4 text-fern-600" />
          </div>
          <p className="text-xs text-slate-500">
            {myLoc
              ? `Cập nhật ${formatRelativeVi(myLoc.recorded_at)}`
              : 'Chưa chia sẻ vị trí hiện tại'}
          </p>
          <div className="pt-2 border-t border-[#e8eae6] dark:border-[#232926] flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              {myBattery?.charging ? (
                <BatteryCharging className="h-4 w-4 text-emerald-500" />
              ) : (
                <Battery className="h-4 w-4 text-slate-500" />
              )}
              Pin thiết bị
            </span>
            <span className="font-semibold">
              {batterySupported && myBattery
                ? `${myBattery.level}% ${myBattery.charging ? '(Đang sạc)' : ''}`
                : 'Trình duyệt/iOS không hỗ trợ'}
            </span>
          </div>
        </Card>

        <Card className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-500">
              {partner?.display_name || 'Người thương'}
            </span>
            <MapPin className="h-4 w-4 text-rose-500" />
          </div>
          <p className="text-xs text-slate-500">
            {partnerLoc
              ? `Cập nhật ${formatRelativeVi(partnerLoc.recorded_at)}`
              : 'Chưa có dữ liệu vị trí'}
          </p>
          <div className="pt-2 border-t border-[#e8eae6] dark:border-[#232926] flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              {partnerBattery?.is_charging ? (
                <BatteryCharging className="h-4 w-4 text-emerald-500" />
              ) : (
                <Battery className="h-4 w-4 text-slate-500" />
              )}
              Love Battery
            </span>
            <span className="font-semibold">
              {partnerBattery?.is_supported && partnerBattery.level !== null
                ? `${partnerBattery.level}% ${partnerBattery.level <= 15 ? '⚠️ Pin yếu' : ''}`
                : 'Không hỗ trợ trên thiết bị này'}
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
};
